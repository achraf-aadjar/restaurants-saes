package com.saes.backend.security;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

/**
 * Jeton de connexion. Il porte l'identifiant de l'utilisateur, qui ne change
 * jamais (et non son e-mail, qu'il peut modifier dans « Gerer son compte »).
 */
@Service
public class JwtService {

    private final SecretKey signingKey;
    private final Duration expiration;
    private final JdbcTemplate jdbc;

    public JwtService(JdbcTemplate jdbc,
            @Value("${saes.jwt.secret}") String secret,
            @Value("${saes.jwt.expiration-minutes}") long expirationMinutes) {
        this.jdbc = jdbc;
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expiration = Duration.ofMinutes(expirationMinutes);
    }

    public Duration expiration() {
        return expiration;
    }

    public String generate(Long userId, boolean mfaVerifiee) {
        Instant creation = Instant.now();
        Instant expire = creation.plus(expiration);
        UUID session = UUID.randomUUID();
        jdbc.update("delete from session_auth where expire_a <= now()");
        jdbc.update("insert into session_auth (id, utilisateur_id, expire_a, mfa_verifiee) values (?, ?, ?, ?)",
                session, userId, Timestamp.from(expire), mfaVerifiee);
        return Jwts.builder()
                .id(session.toString())
                .subject(String.valueOf(userId))
                .issuedAt(Date.from(creation))
                .expiration(Date.from(expire))
                .signWith(signingKey)
                .compact();
    }

    public record Session(Long utilisateurId, boolean mfaVerifiee) {}

    public Session session(String token) {
        var claims = lire(token);
        var id = UUID.fromString(claims.getId());
        Long utilisateur = Long.valueOf(claims.getSubject());
        List<Boolean> sessions = jdbc.queryForList("""
                select mfa_verifiee from session_auth
                where id = ? and utilisateur_id = ? and expire_a > now()
                """, Boolean.class, id, utilisateur);
        return sessions.isEmpty() ? null : new Session(utilisateur, sessions.getFirst());
    }

    public void revoquer(String token) {
        if (token == null) {
            return;
        }
        try {
            jdbc.update("delete from session_auth where id = ?", UUID.fromString(lire(token).getId()));
        } catch (JwtException | IllegalArgumentException ignored) {
            // La session est déjà inutilisable.
        }
    }

    private io.jsonwebtoken.Claims lire(String token) {
        var claims = Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
        if (claims.getId() == null) {
            throw new IllegalArgumentException("Jeton sans identifiant de session.");
        }
        return claims;
    }
}
