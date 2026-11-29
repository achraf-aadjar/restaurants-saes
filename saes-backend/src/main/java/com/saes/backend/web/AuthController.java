package com.saes.backend.web;

import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.saes.backend.security.JwtService;
import com.saes.backend.security.LimiteConnexions;
import com.saes.backend.security.SessionNavigateur;
import com.saes.backend.service.AuthService;
import com.saes.backend.web.dto.AuthResponse;
import com.saes.backend.web.dto.GoogleAuthRequest;
import com.saes.backend.web.dto.InscriptionRequest;
import com.saes.backend.web.dto.LoginRequest;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/**
 * S'inscrire et S'authentifier (cahier des charges §4.1). Accessible sans
 * etre connecte.
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;
    private final SessionNavigateur navigateur;
    private final LimiteConnexions limite;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> inscrire(
            @Valid @RequestBody InscriptionRequest request, HttpServletRequest requete) {
        limite.verifierInscription(requete.getRemoteAddr());
        return reponse(authService.inscrire(request), requete, HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> authentifier(
            @Valid @RequestBody LoginRequest request, HttpServletRequest requete) {
        limite.verifierSource(requete.getRemoteAddr());
        return reponse(authService.authentifier(request, requete.getRemoteAddr()), requete, HttpStatus.OK);
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> authentifierGoogle(
            @Valid @RequestBody GoogleAuthRequest request, HttpServletRequest requete) {
        limite.verifierGoogle(requete.getRemoteAddr());
        return reponse(authService.authentifierGoogle(request), requete, HttpStatus.OK);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> deconnecter(HttpServletRequest requete) {
        jwtService.revoquer(navigateur.jeton(requete));
        var reponse = ResponseEntity.noContent().cacheControl(CacheControl.noStore());
        if (navigateur.demandee(requete)) {
            reponse.header(HttpHeaders.SET_COOKIE, navigateur.cookie("", Duration.ZERO).toString());
        }
        return reponse.build();
    }

    private ResponseEntity<AuthResponse> reponse(
            AuthResponse connexion, HttpServletRequest requete, HttpStatus statut) {
        var reponse = ResponseEntity.status(statut).cacheControl(CacheControl.noStore());
        if (navigateur.demandee(requete)) {
            jwtService.revoquer(navigateur.jeton(requete));
            return reponse
                    .header(HttpHeaders.SET_COOKIE, navigateur.cookie(connexion.token(), jwtService.expiration()).toString())
                    .body(new AuthResponse(null, connexion.utilisateur()));
        }
        return reponse.body(connexion);
    }
}
