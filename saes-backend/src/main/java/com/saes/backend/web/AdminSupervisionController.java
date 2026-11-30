package com.saes.backend.web;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.saes.backend.domain.Restaurant;
import com.saes.backend.repository.RestaurantRepository;
import com.saes.backend.service.GerantCommandeService;
import com.saes.backend.service.GerantMenuService;
import com.saes.backend.service.GerantPlatService;
import com.saes.backend.service.GerantRapportService;
import com.saes.backend.service.GerantReservationService;
import com.saes.backend.service.GerantStatistiquesService;
import com.saes.backend.service.GerantStockService;
import com.saes.backend.service.RecommandationService;
import com.saes.backend.web.dto.CommandeDto;
import com.saes.backend.web.dto.IngredientDto;
import com.saes.backend.web.dto.MenuGerantDto;
import com.saes.backend.web.dto.PlatGerantDto;
import com.saes.backend.web.dto.RapportFinancierDto;
import com.saes.backend.web.dto.RecommandationDto;
import com.saes.backend.web.dto.ReservationGerantDto;
import com.saes.backend.web.dto.StatistiquesVentesDto;
import com.saes.backend.web.error.ApiException;

import lombok.RequiredArgsConstructor;

/**
 * Supervision d'un restaurant par l'administrateur : tout ce que son gerant
 * voit, c'est-a-dire les plats, les menus, les stocks, les reservations, les
 * commandes en cours, les rapports financiers, les statistiques de ventes et
 * les recommandations d'approvisionnement.
 *
 * <p>CAHIER DES CHARGES (revision) : le §4.2, le §4.3, le §4.5 et le §4.6
 * decrivent ces fonctions pour le gerant ; l'administrateur doit desormais
 * voir le meme contenu, pour chaque restaurant qu'il supervise.
 *
 * <p>Il y accede <b>en lecture seule</b> : ce controleur n'expose que des
 * GET, aucune route d'ecriture. L'administrateur ne peut donc ni creer un
 * plat, ni modifier un stock, ni declarer une commande abandonnee ; ces
 * ecritures restent au gerant du restaurant. Le calcul est celui du gerant
 * (les memes services), pour que les deux voient exactement les memes
 * chiffres.
 *
 * <p>Securite : /api/admin/** est reserve au role ADMINISTRATEUR (SecurityConfig).
 */
@RestController
@RequestMapping("/api/admin/restaurants/{restaurantId}")
@RequiredArgsConstructor
public class AdminSupervisionController {

    private final RestaurantRepository restaurantRepository;
    private final GerantStatistiquesService statistiquesService;
    private final GerantRapportService rapportService;
    private final GerantStockService stockService;
    private final RecommandationService recommandationService;
    private final GerantPlatService platService;
    private final GerantMenuService menuService;
    private final GerantReservationService reservationService;
    private final GerantCommandeService commandeService;

    @GetMapping("/statistiques-ventes")
    public StatistiquesVentesDto statistiques(
            @PathVariable Long restaurantId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate debut,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fin) {
        return statistiquesService.consulterPourRestaurant(restaurant(restaurantId), debut, fin);
    }

    @GetMapping("/rapports-financiers")
    public RapportFinancierDto rapports(
            @PathVariable Long restaurantId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate debut,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fin) {
        return rapportService.consulterPourRestaurant(restaurant(restaurantId), debut, fin);
    }

    @GetMapping("/stocks")
    public List<IngredientDto> stocks(@PathVariable Long restaurantId) {
        return stockService.listerPourRestaurant(restaurant(restaurantId));
    }

    @GetMapping("/recommandations")
    public List<RecommandationDto> recommandations(@PathVariable Long restaurantId) {
        return recommandationService.listerPourRestaurant(restaurant(restaurantId));
    }

    @GetMapping("/plats")
    public List<PlatGerantDto> plats(@PathVariable Long restaurantId) {
        return platService.listerPourRestaurant(restaurant(restaurantId));
    }

    @GetMapping("/menus")
    public List<MenuGerantDto> menus(@PathVariable Long restaurantId) {
        return menuService.listerPourRestaurant(restaurant(restaurantId));
    }

    @GetMapping("/reservations")
    public List<ReservationGerantDto> reservations(@PathVariable Long restaurantId) {
        return reservationService.aVenirPourRestaurant(restaurant(restaurantId));
    }

    @GetMapping("/commandes")
    public List<CommandeDto> commandes(@PathVariable Long restaurantId) {
        return commandeService.commandesAbandonnablesPourRestaurant(restaurant(restaurantId));
    }

    private Restaurant restaurant(Long id) {
        return restaurantRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Restaurant introuvable"));
    }
}
