package com.saes.backend.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import com.saes.backend.web.error.ApiException;

@Service
public class DoubleAuthentification {

    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private final boolean obligatoire;
    private final Map<Long, byte[]> secrets;
    private final JdbcTemplate jdbc;

    public DoubleAuthentification(JdbcTemplate jdbc,
            @Value("${saes.admin-mfa.required:false}") boolean obligatoire,
            @Value("${saes.admin-mfa.secrets:}") String configuration) {
        this.jdbc = jdbc;
        this.obligatoire = obligatoire;
        this.secrets = lireSecrets(configuration);
    }

    public boolean requise(Long utilisateurId, boolean administrateur) {
        return administrateur && (obligatoire || secrets.containsKey(utilisateurId));
    }

    public boolean verifier(Long utilisateurId, boolean administrateur, String code) {
        if (!requise(utilisateurId, administrateur)) {
            return false;
        }
        byte[] secret = secrets.get(utilisateurId);
        if (secret == null) {
            throw ApiException.forbidden("La double authentification de ce compte doit être configurée.");
        }
        if (code == null || code.isBlank()) {
            throw new ApiException(HttpStatus.PRECONDITION_REQUIRED,
                    "Saisissez le code de votre application d’authentification.");
        }

        long pasActuel = Instant.now().getEpochSecond() / 30;
        for (long pas = pasActuel - 1; pas <= pasActuel + 1; pas++) {
            if (MessageDigest.isEqual(code.getBytes(StandardCharsets.US_ASCII), codePour(secret, pas))) {
                int utilise = jdbc.update("""
                        insert into dernier_code_admin (utilisateur_id, pas_temps) values (?, ?)
                        on conflict (utilisateur_id) do update set pas_temps = excluded.pas_temps
                        where dernier_code_admin.pas_temps < excluded.pas_temps
                        """, utilisateurId, pas);
                if (utilise == 1) {
                    return true;
                }
                break;
            }
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "Code de vérification invalide ou déjà utilisé.");
    }

    static byte[] codePour(byte[] secret, long pas) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(secret, "HmacSHA1"));
            byte[] hmac = mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(pas).array());
            int position = hmac[hmac.length - 1] & 0x0f;
            int valeur = ByteBuffer.wrap(hmac).getInt(position) & Integer.MAX_VALUE;
            return String.format(Locale.ROOT, "%06d", valeur % 1_000_000).getBytes(StandardCharsets.US_ASCII);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Calcul TOTP indisponible.", e);
        }
    }

    private static Map<Long, byte[]> lireSecrets(String configuration) {
        Map<Long, byte[]> valeurs = new HashMap<>();
        if (configuration.isBlank()) {
            return Map.of();
        }
        for (String entree : configuration.split(",", -1)) {
            String[] elements = entree.strip().split(":", -1);
            try {
                long id = Long.parseLong(elements[0]);
                if (elements.length != 2 || id <= 0 || valeurs.putIfAbsent(id, decoder(elements[1])) != null) {
                    throw new IllegalArgumentException();
                }
            } catch (RuntimeException e) {
                throw new IllegalArgumentException("SAES_ADMIN_TOTP_SECRETS doit contenir des paires ID:SECRET_BASE32 uniques.");
            }
        }
        return Map.copyOf(valeurs);
    }

    private static byte[] decoder(String valeur) {
        if (!valeur.matches("[A-Z2-7]{32}")) {
            throw new IllegalArgumentException();
        }
        byte[] secret = new byte[20];
        int bits = 0;
        int tampon = 0;
        int position = 0;
        for (char lettre : valeur.toCharArray()) {
            tampon = (tampon << 5) | ALPHABET.indexOf(lettre);
            bits += 5;
            if (bits >= 8) {
                bits -= 8;
                secret[position++] = (byte) (tampon >>> bits);
            }
        }
        return secret;
    }
}
