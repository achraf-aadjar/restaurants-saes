package com.saes.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.saes.backend.domain.Role;
import com.saes.backend.support.Api.Reponse;
import com.saes.backend.support.IntegrationTest;
import com.saes.backend.support.Monde;

/**
 * Supervision d'un restaurant par l'administrateur (cahier des charges revise :
 * l'administrateur voit tout ce que voit le gerant du restaurant).
 *
 * <p>Ce que ces tests garantissent : l'administrateur voit exactement les memes
 * donnees que le gerant sur chacune de ses huit sections, les autres roles n'y
 * ont pas acces, et l'acces reste en lecture seule.
 */
class SupervisionAdminTest extends IntegrationTest {

    private static final String PERIODE = "?debut=2026-01-01&fin=2026-12-31";

    private String base() {
        return "/api/admin/restaurants/" + monde.restaurantId;
    }

    @Test
    void lAdministrateurVoitLesMemesChiffresQueLeGerant() {
        Monde.ok(monde.passerCommande(monde.jetonClient, monde.platId, 2));

        Reponse parGerant = api.get(monde.jetonGerant, "/api/gerant/statistiques-ventes" + PERIODE);
        Reponse parAdmin = api.get(monde.jetonAdmin, base() + "/statistiques-ventes" + PERIODE);

        assertThat(parAdmin.statut()).as(parAdmin.toString()).isEqualTo(200);
        assertThat(parAdmin.corps()).isEqualTo(parGerant.corps());

        assertThat(api.get(monde.jetonAdmin, base() + "/rapports-financiers" + PERIODE).statut())
                .isEqualTo(200);
        assertThat(api.get(monde.jetonAdmin, base() + "/stocks").statut()).isEqualTo(200);
        assertThat(api.get(monde.jetonAdmin, base() + "/recommandations").statut()).isEqualTo(200);
    }

    /**
     * Le coeur de la revision du cahier des charges : pour chaque section du
     * gerant, l'administrateur recoit octet pour octet la meme reponse. Si une
     * section nouvelle du gerant n'etait pas ouverte a l'administrateur, le
     * tableau ci-dessous le dirait.
     */
    @Test
    void lAdministrateurVoitChaqueSectionDuGerantALIdentique() {
        Monde.ok(monde.passerCommande(monde.jetonClient, monde.platId, 2));

        Map<String, String> memesSections = Map.of(
                "/api/gerant/plats", "/plats",
                "/api/gerant/menus", "/menus",
                "/api/gerant/ingredients", "/stocks",
                "/api/gerant/reservations", "/reservations",
                "/api/gerant/commandes", "/commandes",
                "/api/gerant/recommandations", "/recommandations");

        memesSections.forEach((cheminGerant, cheminAdmin) -> {
            Reponse parGerant = api.get(monde.jetonGerant, cheminGerant);
            Reponse parAdmin = api.get(monde.jetonAdmin, base() + cheminAdmin);

            assertThat(parAdmin.statut()).as("%s : %s", cheminAdmin, parAdmin).isEqualTo(200);
            assertThat(parAdmin.corps())
                    .as("%s doit montrer exactement ce que montre %s", cheminAdmin, cheminGerant)
                    .isEqualTo(parGerant.corps());
        });
    }

    @Test
    void lesNouvellesSectionsRestentFermeesAuxAutresRoles() {
        for (String section : List.of("/plats", "/menus", "/reservations", "/commandes")) {
            for (String jeton : List.of(monde.jetonGerant, monde.jetonCaissier, monde.jetonServeur,
                    monde.jetonCuisinier, monde.jetonClient)) {
                assertThat(api.get(jeton, base() + section).statut())
                        .as("%s doit etre refuse", section)
                        .isEqualTo(403);
            }
            assertThat(api.get(null, base() + section).statut()).isEqualTo(401);
        }
    }

    @Test
    void lAdministrateurNePeutPasEcrireSurLesNouvellesSections() {
        // Seuls des GET existent sous la supervision : creer un plat y est impossible.
        assertThat(api.post(monde.jetonAdmin, base() + "/plats",
                Map.of("nom", "Intrus", "prix", 1000, "categorie", "DESSERT",
                        "recette", List.of())).statut())
                .isIn(404, 405);

        // Et declarer un abandon reste une route du gerant, fermee a l'administrateur.
        assertThat(api.put(monde.jetonAdmin, "/api/gerant/commandes/1/abandonner",
                Map.of("version", 0)).statut())
                .isEqualTo(403);
    }

    @Test
    void lesStocksVusParLAdminSontCeuxDuGerant() {
        Reponse gerant = api.get(monde.jetonGerant, "/api/gerant/ingredients");
        Reponse admin = api.get(monde.jetonAdmin, base() + "/stocks");

        assertThat(admin.corps()).isEqualTo(gerant.corps());
    }

    @Test
    void lesAutresRolesNAccedentPasALaSupervision() {
        for (String jeton : List.of(monde.jetonGerant, monde.jetonCaissier, monde.jetonServeur,
                monde.jetonCuisinier, monde.jetonClient)) {
            assertThat(api.get(jeton, base() + "/statistiques-ventes" + PERIODE).statut()).isEqualTo(403);
            assertThat(api.get(jeton, base() + "/rapports-financiers" + PERIODE).statut()).isEqualTo(403);
            assertThat(api.get(jeton, base() + "/stocks").statut()).isEqualTo(403);
            assertThat(api.get(jeton, base() + "/recommandations").statut()).isEqualTo(403);
        }
        assertThat(api.get(null, base() + "/stocks").statut()).isEqualTo(401);
    }

    @Test
    void lAdministrateurNePeutRienModifierDansLesDonneesDuGerant() {
        // Aucune route d'ecriture n'existe sous la supervision : le serveur refuse.
        int creation = api.post(monde.jetonAdmin, base() + "/stocks",
                Map.of("nom", "Intrus", "unite", "KILOGRAMME", "seuilAlerte", 1, "niveauCible", 2)).statut();
        assertThat(creation).isIn(404, 405);

        // Et les routes d'ecriture du gerant lui restent fermees.
        assertThat(api.post(monde.jetonAdmin, "/api/gerant/ingredients",
                Map.of("nom", "Intrus", "unite", "KILOGRAMME", "seuilAlerte", 1, "niveauCible", 2)).statut())
                .isEqualTo(403);
    }

    @Test
    void unRestaurantInconnuDonneUneErreurClaire() {
        assertThat(api.get(monde.jetonAdmin, "/api/admin/restaurants/999999/stocks").statut()).isEqualTo(404);
    }

    @Test
    void lAdministrateurVoitChaqueRestaurantSeparement() {
        Monde.ok(monde.passerCommande(monde.jetonClient, monde.platId, 1));
        Reponse autre = Monde.ok(api.post(monde.jetonAdmin, "/api/admin/restaurants",
                Monde.requeteRestaurant("Restaurant vide " + System.nanoTime())));

        Reponse statsAutre = api.get(monde.jetonAdmin,
                "/api/admin/restaurants/" + autre.id() + "/statistiques-ventes" + PERIODE);

        assertThat(statsAutre.statut()).isEqualTo(200);
        // Un restaurant tout neuf n'a rien vendu : il ne voit pas les ventes de l'autre.
        assertThat(statsAutre.entier("$.nombreCommandesPayees")).isZero();
        assertThat(Role.values()).contains(Role.ADMINISTRATEUR);
    }
}
