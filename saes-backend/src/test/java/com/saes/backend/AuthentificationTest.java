package com.saes.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import jakarta.servlet.http.Cookie;

import com.saes.backend.domain.Utilisateur;
import com.saes.backend.support.Api.Reponse;
import com.saes.backend.support.IntegrationTest;
import com.saes.backend.support.Monde;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

/** S'inscrire, S'authentifier (cahier des charges §4.1) et jetons de connexion. */
class AuthentificationTest extends IntegrationTest {

    @Autowired
    private MockMvc mvc;

    private Map<String, Object> inscription(String email) {
        return Map.of("nom", "Fall", "prenom", "Binta", "email", email, "motDePasse", Monde.MOT_DE_PASSE,
                "profil", "ETUDIANT");
    }

    @Test
    void sInscrireCreeUnCompteClientAvecMotDePasseHache() {
        String email = "inscription-" + System.nanoTime() + "@test.sn";

        Reponse reponse = api.post(null, "/api/auth/register", inscription(email));

        assertThat(reponse.statut()).isEqualTo(201);
        assertThat(reponse.<String>lire("$.token")).isNotBlank();
        assertThat(reponse.liste("$.utilisateur.roles")).containsExactly("CLIENT");
        Utilisateur enBase = utilisateurRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(enBase.getMotDePasse()).isNotEqualTo(Monde.MOT_DE_PASSE);
        assertThat(passwordEncoder.matches(Monde.MOT_DE_PASSE, enBase.getMotDePasse())).isTrue();
    }

    @Test
    void sInscrireEnregistreLeProfilEtudiantOuProfesseur() {
        String email = "profil-" + System.nanoTime() + "@test.sn";

        Reponse reponse = api.post(null, "/api/auth/register", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", email, "motDePasse", Monde.MOT_DE_PASSE,
                "profil", "PROFESSEUR"));

        assertThat(reponse.statut()).isEqualTo(201);
        assertThat(reponse.<String>lire("$.utilisateur.profil")).isEqualTo("PROFESSEUR");
        assertThat(utilisateurRepository.findByEmailIgnoreCase(email).orElseThrow().getProfil())
                .isEqualTo(com.saes.backend.domain.ProfilClient.PROFESSEUR);
    }

    @Test
    void sInscrireExigeLeProfilEtRefuseUneValeurInconnue() {
        String email = "sans-profil-" + System.nanoTime() + "@test.sn";

        Reponse sans = api.post(null, "/api/auth/register", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", email, "motDePasse", Monde.MOT_DE_PASSE));
        Reponse inconnu = api.post(null, "/api/auth/register", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", email, "motDePasse", Monde.MOT_DE_PASSE,
                "profil", "ADMINISTRATEUR"));

        assertThat(sans.statut()).isEqualTo(400);
        assertThat(inconnu.statut()).isEqualTo(400);
        assertThat(utilisateurRepository.findByEmailIgnoreCase(email)).isEmpty();
    }

    @Test
    void leProfilNeDonneAucunRole() {
        String email = "profil-role-" + System.nanoTime() + "@test.sn";

        Reponse reponse = api.post(null, "/api/auth/register", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", email, "motDePasse", Monde.MOT_DE_PASSE,
                "profil", "PROFESSEUR"));

        // Professeur est un profil, pas un role : aucun droit en plus d'un client.
        assertThat(reponse.liste("$.utilisateur.roles")).containsExactly("CLIENT");
    }

    @Test
    void unClientChangeSonProfilDansMonCompteEtLeGardeSiOnNeLEnvoiePas() {
        String email = "compte-profil-" + System.nanoTime() + "@test.sn";
        String jeton = api.post(null, "/api/auth/register", inscription(email)).lire("$.token");

        Reponse change = api.put(jeton, "/api/me", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", email, "profil", "PROFESSEUR"));
        assertThat(change.statut()).as(change.toString()).isEqualTo(200);
        assertThat(change.<String>lire("$.profil")).isEqualTo("PROFESSEUR");

        // Sans profil dans la requete, il reste ce qu'il etait.
        Reponse garde = api.put(jeton, "/api/me", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", email));
        assertThat(garde.statut()).as(garde.toString()).isEqualTo(200);
        assertThat(garde.<String>lire("$.profil")).isEqualTo("PROFESSEUR");
    }

    @Test
    void sInscrireEstRefuseSiLAdresseEstDejaUtilisee() {
        String email = "doublon-" + System.nanoTime() + "@test.sn";
        assertThat(api.post(null, "/api/auth/register", inscription(email)).statut()).isEqualTo(201);

        Reponse doublon = api.post(null, "/api/auth/register", inscription(email.toUpperCase()));

        assertThat(doublon.statut()).isEqualTo(409);
    }

    @Test
    void sInscrireRefuseUnMotDePasseTropCourt() {
        Reponse reponse = api.post(null, "/api/auth/register", Map.of(
                "nom", "Fall", "prenom", "Binta", "email", "court-" + System.nanoTime() + "@test.sn",
                "motDePasse", "1234567", "profil", "ETUDIANT"));

        assertThat(reponse.statut()).isEqualTo(400);
    }

    @Test
    void sAuthentifierRefuseUnMauvaisMotDePasse() {
        String email = "connexion-" + System.nanoTime() + "@test.sn";
        api.post(null, "/api/auth/register", inscription(email));

        Reponse reponse = api.post(null, "/api/auth/login", Map.of("email", email, "motDePasse", "mauvais-mot"));

        assertThat(reponse.statut()).isEqualTo(401);
    }

    @Test
    void unCompteDesactiveNePeutPlusSeConnecterNiUtiliserSonJeton() {
        String email = "desactive-" + System.nanoTime() + "@test.sn";
        Reponse inscription = api.post(null, "/api/auth/register", inscription(email));
        String jeton = inscription.lire("$.token");
        long id = inscription.entier("$.utilisateur.id");

        assertThat(api.put(monde.jetonAdmin, "/api/admin/users/" + id + "/desactiver", null).statut()).isEqualTo(200);

        assertThat(api.post(null, "/api/auth/login", Map.of("email", email, "motDePasse", Monde.MOT_DE_PASSE))
                .statut()).isEqualTo(401);
        assertThat(api.get(jeton, "/api/me").statut()).isEqualTo(401);
    }

    @Test
    void sansJetonLesFonctionsConnecteesRepondent401() {
        assertThat(api.get(null, "/api/me").statut()).isEqualTo(401);
        assertThat(api.get(null, "/api/commandes").statut()).isEqualTo(401);
        assertThat(api.get(null, "/api/gerant/plats").statut()).isEqualTo(401);
    }

    @Test
    void consulterLesMenusEstPossibleSansCompte() {
        assertThat(api.get(null, "/api/public/restaurants").statut()).isEqualTo(200);
        assertThat(api.get(null, "/api/public/restaurants/" + monde.restaurantId + "/menus").statut()).isEqualTo(200);
    }

    @Test
    void unJetonInvalideFalsifieOuExpireEstRefuse() {
        long clientId = api.get(monde.jetonClient, "/api/me").entier("$.id");
        var bonneCle = Keys.hmacShaKeyFor(SECRET_JWT.getBytes(StandardCharsets.UTF_8));
        var autreCle = Keys.hmacShaKeyFor("une-autre-cle-de-signature-de-32-caracteres".getBytes(StandardCharsets.UTF_8));
        Date ilYAUneHeure = new Date(System.currentTimeMillis() - 3_600_000);

        String expire = Jwts.builder().subject(String.valueOf(clientId))
                .issuedAt(new Date(ilYAUneHeure.getTime() - 60_000)).expiration(ilYAUneHeure)
                .signWith(bonneCle).compact();
        String falsifie = Jwts.builder().subject(String.valueOf(clientId))
                .expiration(new Date(System.currentTimeMillis() + 3_600_000))
                .signWith(autreCle).compact();

        assertThat(api.get("pas-un-jeton", "/api/me").statut()).isEqualTo(401);
        assertThat(api.get(expire, "/api/me").statut()).isEqualTo(401);
        assertThat(api.get(falsifie, "/api/me").statut()).isEqualTo(401);
        assertThat(api.get(monde.jetonClient, "/api/me").statut()).isEqualTo(200);
    }

    @Test
    void connexionGoogleRefuseUnJetonQueGoogleNAPasSigne() {
        Reponse reponse = api.post(null, "/api/auth/google", Map.of("idToken", "faux-jeton"));

        assertThat(reponse.statut()).isEqualTo(400);
    }
    @Test
    void uneSessionNavigateurUtiliseUnCookieProtegeEtSeRevoque() throws Exception {
        var inscription = mvc.perform(post("/api/auth/register")
                        .header("X-SAES-Session", "browser")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nom":"Fall","prenom":"Binta","email":"session-cookie@test.sn",
                                 "motDePasse":"motdepasse-test","profil":"ETUDIANT"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn().getResponse();
        String setCookie = inscription.getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookie).contains("__Host-saes_session=", "HttpOnly", "Secure", "SameSite=Strict",
                "Max-Age=1800");
        String cookieBrut = setCookie.split(";", 2)[0];
        String token = cookieBrut.substring(cookieBrut.indexOf('=') + 1);
        Cookie session = new Cookie("__Host-saes_session", token);

        mvc.perform(get("/api/me").cookie(session)).andExpect(status().isOk());
        mvc.perform(delete("/api/me").cookie(session)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/logout").cookie(session).header("X-SAES-Session", "browser"))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, org.hamcrest.Matchers.containsString("Max-Age=0")));
        mvc.perform(get("/api/me").cookie(session)).andExpect(status().isUnauthorized());
    }

    @Test
    void tropDeTentativesParAdresseEtCompteSontRefusees() {
        String email = "limite-" + System.nanoTime() + "@test.sn";
        var corps = Map.of("email", email, "motDePasse", "mot-de-passe-invalide");
        for (int i = 0; i < 8; i++) {
            assertThat(api.post(null, "/api/auth/login", corps).statut()).isEqualTo(401);
        }
        Map<String, Object> autreCasse = Map.of("email", email.toUpperCase(), "motDePasse", "incorrect");
        assertThat(api.post(null, "/api/auth/login", autreCasse).statut()).isEqualTo(429);
    }

    @Test
    void lePortailEquipeRefuseLesComptesClientsCoteServeur() {
        String email = "equipe-" + System.nanoTime() + "@test.sn";
        assertThat(api.post(null, "/api/auth/register", inscription(email)).statut()).isEqualTo(201);
        assertThat(api.post(null, "/api/auth/login",
                Map.of("email", email, "motDePasse", Monde.MOT_DE_PASSE, "equipe", true)).statut())
                .isEqualTo(403);
    }
}
