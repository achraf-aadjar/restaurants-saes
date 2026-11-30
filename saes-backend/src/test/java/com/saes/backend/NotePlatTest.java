package com.saes.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import com.saes.backend.support.Api.Reponse;
import com.saes.backend.support.IntegrationTest;

/** Noter un plat : extension hors cahier des charges, a la demande (tout client connecte). */
class NotePlatTest extends IntegrationTest {

    private String moyenneDuPlat() {
        return "$[0].plats[?(@.id == " + monde.platId + ")].moyenneNote";
    }

    @Test
    void unClientPeutNoterUnPlatEtSaMoyenneApparaitSurLaCartePublique() {
        Reponse note = api.put(monde.jetonClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 4));

        assertThat(note.statut()).as(note.toString()).isEqualTo(200);
        assertThat(note.entier("$.note")).isEqualTo(4);
        assertThat(note.decimal("$.moyenneNote")).isEqualTo(4.0);
        assertThat(note.entier("$.nombreNotes")).isEqualTo(1);

        Reponse carte = api.get(null, "/api/public/restaurants/" + monde.restaurantId + "/menus");
        assertThat(carte.statut()).isEqualTo(200);
        assertThat(carte.liste(moyenneDuPlat())).containsExactly(4.0);
    }

    @Test
    void renoterUnPlatMetAJourSaNoteAuLieuDEnAjouterUneAutre() {
        Reponse premiere = api.put(monde.jetonClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 2));
        assertThat(premiere.statut()).isEqualTo(200);

        Reponse seconde = api.put(monde.jetonClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 5));
        assertThat(seconde.statut()).isEqualTo(200);
        assertThat(seconde.entier("$.nombreNotes")).isEqualTo(1);
        assertThat(seconde.decimal("$.moyenneNote")).isEqualTo(5.0);
    }

    @Test
    void unPlatSansNoteNAPasDeMoyenne() {
        Reponse carte = api.get(null, "/api/public/restaurants/" + monde.restaurantId + "/menus");
        assertThat(carte.liste(moyenneDuPlat())).containsExactly((Object) null);
    }

    @Test
    void uneNoteHorsDeUnACinqEstRefusee() {
        assertThat(api.put(monde.jetonClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 0)).statut())
                .isEqualTo(400);
        assertThat(api.put(monde.jetonClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 6)).statut())
                .isEqualTo(400);
    }

    @Test
    void deuxClientsNotentLeMemePlatEtLaMoyenneEstRecalculee() {
        String autreClient = monde.nouveauClient();
        api.put(monde.jetonClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 3));
        api.put(autreClient, "/api/plats/" + monde.platId + "/note", Map.of("note", 5));

        Reponse mesNotes = api.get(monde.jetonClient, "/api/plats/mes-notes?platIds=" + monde.platId);
        assertThat(mesNotes.statut()).isEqualTo(200);
        assertThat(mesNotes.entier("$['" + monde.platId + "']")).isEqualTo(3);

        Reponse carte = api.get(null, "/api/public/restaurants/" + monde.restaurantId + "/menus");
        assertThat(carte.liste(moyenneDuPlat())).containsExactly(4.0);
    }
}
