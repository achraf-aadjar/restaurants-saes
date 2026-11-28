package com.saes.backend.security;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.saes.backend.web.error.ApiException;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class LimiteConnexions {

    private final JdbcTemplate jdbc;
    private final AtomicLong dernierNettoyage = new AtomicLong();

    public void verifier(String adresse, String email) {
        nettoyer();
        consommer("source:" + adresse, 60);
        String compte = email.strip().toLowerCase(Locale.ROOT);
        consommer("source-compte:" + adresse + ":" + compte, 8);
        consommer("compte:" + compte, 30);
    }

    public void verifierGoogle(String adresse) {
        nettoyer();
        consommer("source:" + adresse, 60);
    }

    private void consommer(String cle, int maximum) {
        String empreinte = HexFormat.of().formatHex(sha256(cle));
        int accepte = jdbc.update("""
                insert into tentative_auth (cle, expire_a, tentatives)
                values (?, now() + interval '10 minutes', 1)
                on conflict (cle) do update set
                    tentatives = case when tentative_auth.expire_a <= now()
                        then 1 else tentative_auth.tentatives + 1 end,
                    expire_a = case when tentative_auth.expire_a <= now()
                        then excluded.expire_a else tentative_auth.expire_a end
                where tentative_auth.expire_a <= now() or tentative_auth.tentatives < ?
                """, empreinte, maximum);
        if (accepte == 0) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Trop de tentatives de connexion. Réessayez dans quelques minutes.");
        }
    }

    private static byte[] sha256(String valeur) {
        try {
            return java.security.MessageDigest.getInstance("SHA-256")
                    .digest(valeur.getBytes(StandardCharsets.UTF_8));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private void nettoyer() {
        long precedent = dernierNettoyage.get();
        long maintenant = System.currentTimeMillis();
        if (maintenant - precedent >= Duration.ofMinutes(10).toMillis()
                && dernierNettoyage.compareAndSet(precedent, maintenant)) {
            jdbc.update("delete from tentative_auth where expire_a <= now()");
        }
    }
}
