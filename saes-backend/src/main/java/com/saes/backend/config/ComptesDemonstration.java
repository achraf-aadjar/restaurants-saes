package com.saes.backend.config;

import java.util.Comparator;
import java.util.EnumSet;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.saes.backend.domain.ProfilClient;
import com.saes.backend.domain.Restaurant;
import com.saes.backend.domain.Role;
import com.saes.backend.domain.Utilisateur;
import com.saes.backend.repository.RestaurantRepository;
import com.saes.backend.repository.UtilisateurRepository;

import lombok.RequiredArgsConstructor;

/**
 * Comptes de demonstration sur une installation en ligne (soutenance) : un par
 * role du personnel et un client, jamais d'administrateur. Rien n'est cree sans
 * SAES_DEMO_MOT_DE_PASSE, et un compte existant n'est jamais modifie. Retirer
 * la variable ne supprime pas les comptes : l'administrateur les desactive.
 */
@Component
@RequiredArgsConstructor
class ComptesDemonstration implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(ComptesDemonstration.class);

    private final UtilisateurRepository utilisateurRepository;
    private final RestaurantRepository restaurantRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${saes.demo.mot-de-passe:${SAES_DEMO_MOT_DE_PASSE:}}")
    private String motDePasse;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (motDePasse.isBlank()) {
            return;
        }
        if (motDePasse.length() < 8) {
            throw new IllegalStateException("SAES_DEMO_MOT_DE_PASSE doit contenir au moins 8 caracteres");
        }
        Restaurant restaurant = restaurantRepository.findAll().stream()
                .filter(Restaurant::isEstActif)
                .min(Comparator.comparing(Restaurant::getId))
                .orElse(null);
        if (restaurant == null) {
            LOG.warn("Comptes de demonstration non crees : aucun restaurant actif");
            return;
        }

        creer("Faye", "Khadim", "gerant@saes.sn", Role.GERANT, restaurant);
        creer("Diop", "Mariama", "caissier@saes.sn", Role.CAISSIER, restaurant);
        creer("Ndiaye", "Fallou", "cuisinier@saes.sn", Role.CUISINIER, restaurant);
        creer("Ba", "Omar", "serveur@saes.sn", Role.SERVEUR, restaurant);
        creer("Aadjar", "Achraf", "client@saes.sn", Role.CLIENT, null);
    }

    private void creer(String nom, String prenom, String email, Role role, Restaurant restaurant) {
        if (utilisateurRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        Utilisateur compte = new Utilisateur();
        compte.setNom(nom);
        compte.setPrenom(prenom);
        compte.setEmail(email);
        compte.setMotDePasse(passwordEncoder.encode(motDePasse));
        compte.setRoles(EnumSet.of(role));
        compte.setRestaurant(restaurant);
        compte.setProfil(role == Role.CLIENT ? ProfilClient.ETUDIANT : null);
        compte.setEstActif(true);
        utilisateurRepository.save(compte);
        LOG.info("Compte de demonstration cree : {}", email);
    }
}
