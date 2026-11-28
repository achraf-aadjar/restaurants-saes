package com.saes.backend.security;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

@Component
public class SessionNavigateur {

    private static final String ENTETE = "X-SAES-Session";
    private static final String BEARER = "Bearer ";
    private final boolean secure;
    private final String nom;

    public SessionNavigateur(@Value("${saes.session.secure:true}") boolean secure) {
        this.secure = secure;
        this.nom = secure ? "__Host-saes_session" : "saes_session";
    }

    public boolean demandee(HttpServletRequest requete) {
        return "browser".equals(requete.getHeader(ENTETE));
    }

    public String jeton(HttpServletRequest requete) {
        String autorisation = requete.getHeader("Authorization");
        if (autorisation != null && autorisation.startsWith(BEARER)) {
            return autorisation.substring(BEARER.length());
        }

        // Un formulaire tiers ne peut pas envoyer cet en-tête. Le CORS limite
        // son usage côté navigateur aux origines explicitement autorisées.
        if (!demandee(requete) && !"GET".equals(requete.getMethod()) && !"HEAD".equals(requete.getMethod())) {
            return null;
        }

        Cookie[] cookies = requete.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if (nom.equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }

    public ResponseCookie cookie(String token, Duration duree) {
        return ResponseCookie.from(nom, token)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Strict")
                .path("/")
                .maxAge(duree)
                .build();
    }
}
