package com.saes.backend.security;

import java.io.IOException;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.saes.backend.domain.Role;
import com.saes.backend.repository.UtilisateurRepository;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final SessionNavigateur navigateur;
    private final DoubleAuthentification mfa;
    private final UtilisateurRepository utilisateurRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String jeton = navigateur.jeton(request);
        if (jeton != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                var session = jwtService.session(jeton);
                if (session != null) {
                    utilisateurRepository.findById(session.utilisateurId())
                            .filter(utilisateur -> session.mfaVerifiee() || !mfa.requise(
                                    utilisateur.getId(), utilisateur.getRoles().contains(Role.ADMINISTRATEUR)))
                            .map(UserPrincipal::new)
                            .filter(UserPrincipal::isEnabled)
                            .ifPresent(principal -> {
                                var authentication = new UsernamePasswordAuthenticationToken(
                                        principal, null, principal.getAuthorities());
                                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                                SecurityContextHolder.getContext().setAuthentication(authentication);
                            });
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // Jeton invalide ou expiré : Spring renvoie 401 si nécessaire.
            }
        }

        filterChain.doFilter(request, response);
    }
}
