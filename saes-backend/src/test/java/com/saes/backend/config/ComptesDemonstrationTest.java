package com.saes.backend.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import com.saes.backend.domain.Restaurant;
import com.saes.backend.domain.Role;
import com.saes.backend.domain.Utilisateur;
import com.saes.backend.repository.RestaurantRepository;
import com.saes.backend.repository.UtilisateurRepository;

class ComptesDemonstrationTest {

    private final UtilisateurRepository utilisateurs = mock(UtilisateurRepository.class);
    private final RestaurantRepository restaurants = mock(RestaurantRepository.class);
    private final PasswordEncoder encodeur = new BCryptPasswordEncoder();
    private final Restaurant restaurant = new Restaurant();
    private ComptesDemonstration comptes;

    @BeforeEach
    void preparer() {
        restaurant.setId(1L);
        restaurant.setEstActif(true);
        when(restaurants.findAll()).thenReturn(List.of(restaurant));
        comptes = new ComptesDemonstration(utilisateurs, restaurants, encodeur);
    }

    @Test
    void sansVariableRienNEstCree() {
        ReflectionTestUtils.setField(comptes, "motDePasse", "");

        comptes.run(null);

        verify(utilisateurs, never()).save(any());
    }

    @Test
    void leClientEtLePersonnelSontCreesSansAdministrateur() {
        ReflectionTestUtils.setField(comptes, "motDePasse", "mot-de-passe-demo");

        comptes.run(null);

        ArgumentCaptor<Utilisateur> crees = ArgumentCaptor.forClass(Utilisateur.class);
        verify(utilisateurs, times(5)).save(crees.capture());
        assertThat(crees.getAllValues()).allSatisfy(compte -> {
            assertThat(compte.getRoles()).doesNotContain(Role.ADMINISTRATEUR);
            assertThat(encodeur.matches("mot-de-passe-demo", compte.getMotDePasse())).isTrue();
            assertThat(compte.getRestaurant())
                    .isSameAs(compte.getRoles().contains(Role.CLIENT) ? null : restaurant);
        });
    }

    @Test
    void unCompteExistantNEstPasModifie() {
        ReflectionTestUtils.setField(comptes, "motDePasse", "mot-de-passe-demo");
        when(utilisateurs.existsByEmailIgnoreCase("gerant@saes.sn")).thenReturn(true);

        comptes.run(null);

        ArgumentCaptor<Utilisateur> crees = ArgumentCaptor.forClass(Utilisateur.class);
        verify(utilisateurs, times(4)).save(crees.capture());
        assertThat(crees.getAllValues()).extracting(Utilisateur::getEmail).doesNotContain("gerant@saes.sn");
    }
}
