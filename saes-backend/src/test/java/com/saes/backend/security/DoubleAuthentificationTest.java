package com.saes.backend.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;

import com.saes.backend.support.IntegrationTest;
import com.saes.backend.support.Monde;

@TestPropertySource(properties =
        "saes.admin-mfa.secrets=8900000000:GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ,"
                + "8900000001:GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
class DoubleAuthentificationTest extends IntegrationTest {

    private static final byte[] SECRET = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private JwtService jwt;

    @Test
    void leCodeSuitLeVecteurDeReferenceEtNePeutServirQuUneFois() {
        assertThat(new String(DoubleAuthentification.codePour(SECRET, 1), StandardCharsets.US_ASCII))
                .isEqualTo("287082");

        long id = 8900000000L;
        String email = "mfa-admin@test.sn";
        jdbc.update("insert into utilisateur(id, nom, prenom, email, mot_de_passe) values (?, ?, ?, ?, ?)",
                id, "MFA", "Admin", email, passwordEncoder.encode(Monde.MOT_DE_PASSE));
        jdbc.update("insert into utilisateur_role(utilisateur_id, role) values (?, 'ADMINISTRATEUR')", id);

        var sansCode = Map.of("email", email, "motDePasse", Monde.MOT_DE_PASSE, "equipe", true);
        assertThat(api.post(null, "/api/auth/login", sansCode).statut()).isEqualTo(428);
        assertThat(api.get(jwt.generate(id, false), "/api/me").statut()).isEqualTo(401);

        String code = new String(DoubleAuthentification.codePour(SECRET, Instant.now().getEpochSecond() / 30),
                StandardCharsets.US_ASCII);
        var avecCode = Map.of("email", email, "motDePasse", Monde.MOT_DE_PASSE, "code", code, "equipe", true);
        var connexion = api.post(null, "/api/auth/login", avecCode);
        assertThat(connexion.statut()).as(connexion.toString()).isEqualTo(200);
        String jeton = connexion.lire("$.token");
        assertThat(api.get(jeton, "/api/me").statut()).isEqualTo(200);
        assertThat(api.post(null, "/api/auth/login", avecCode).statut()).isEqualTo(401);
    }

    @Test
    void lesEssaisDeCodeNEpuisentPasLeQuotaDuMotDePasse() {
        long id = 8900000001L;
        String email = "mfa-admin-2@test.sn";
        jdbc.update("insert into utilisateur(id, nom, prenom, email, mot_de_passe) values (?, ?, ?, ?, ?)",
                id, "MFA", "Admin2", email, passwordEncoder.encode(Monde.MOT_DE_PASSE));
        jdbc.update("insert into utilisateur_role(utilisateur_id, role) values (?, 'ADMINISTRATEUR')", id);

        var mauvaisCode = Map.of("email", email, "motDePasse", Monde.MOT_DE_PASSE, "code", "000000", "equipe", true);
        // Le quota du mot de passe (8 par adresse+compte) resterait sinon epuise
        // bien avant celui-ci : un code errone ne doit pas y toucher.
        for (int i = 0; i < 9; i++) {
            assertThat(api.post(null, "/api/auth/login", mauvaisCode).statut()).isEqualTo(401);
        }

        // Le mot de passe seul (sans code) continue d'etre accepte : le quota
        // "mot de passe" n'a pas ete consomme par les essais de code ci-dessus.
        var sansCode = Map.of("email", email, "motDePasse", Monde.MOT_DE_PASSE, "equipe", true);
        assertThat(api.post(null, "/api/auth/login", sansCode).statut()).isEqualTo(428);
    }
}
