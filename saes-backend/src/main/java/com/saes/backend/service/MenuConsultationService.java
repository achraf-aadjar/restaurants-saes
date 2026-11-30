package com.saes.backend.service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.saes.backend.domain.Menu;
import com.saes.backend.domain.Plat;
import com.saes.backend.domain.Restaurant;
import com.saes.backend.repository.MenuRepository;
import com.saes.backend.repository.NotePlatRepository;
import com.saes.backend.repository.NotePlatRepository.MoyenneNote;
import com.saes.backend.repository.RestaurantRepository;
import com.saes.backend.web.dto.MenuDto;
import com.saes.backend.web.dto.PlatDto;
import com.saes.backend.web.dto.RestaurantSummaryDto;
import com.saes.backend.web.error.ApiException;

import lombok.RequiredArgsConstructor;

/**
 * Consulter les menus (cahier des charges §4.2) : accessible a toute
 * personne, meme sans compte.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MenuConsultationService {

    private final RestaurantRepository restaurantRepository;
    private final MenuRepository menuRepository;
    private final HoraireService horaireService;
    private final NotePlatRepository notePlatRepository;

    /** « Ouvert » suit la meme regle que le refus de « Passer une commande ». */
    public List<RestaurantSummaryDto> listerRestaurantsActifs() {
        LocalDateTime maintenant = LocalDateTime.ofInstant(Instant.now(), ZoneId.systemDefault());
        return restaurantRepository.findAll().stream()
                .filter(Restaurant::isEstActif)
                .map(r -> RestaurantSummaryDto.from(r,
                        horaireService.plagesDuJour(r, maintenant.toLocalDate()),
                        horaireService.estOuvertA(r, maintenant)))
                .toList();
    }

    public List<MenuDto> menusEnVigueur(Long restaurantId) {
        var restaurant = restaurantRepository.findById(restaurantId)
                .orElseThrow(() -> ApiException.notFound("Restaurant introuvable"));
        if (!restaurant.isEstActif()) {
            throw ApiException.notFound("Restaurant introuvable");
        }
        List<Menu> menus = menuRepository.findEnVigueur(restaurantId, LocalDate.now());

        List<Long> platIds = menus.stream()
                .flatMap(m -> m.getPlats().stream())
                .filter(Plat::isEstActif)
                .map(Plat::getId)
                .distinct()
                .toList();
        Map<Long, MoyenneNote> moyennes = platIds.isEmpty()
                ? Map.of()
                : notePlatRepository.moyennesParPlat(platIds).stream()
                        .collect(Collectors.toMap(MoyenneNote::getPlatId, Function.identity()));

        return menus.stream()
                .map(m -> MenuDto.from(m, plat -> {
                    MoyenneNote agregat = moyennes.get(plat.getId());
                    return agregat == null ? PlatDto.from(plat)
                            : PlatDto.from(plat, agregat.getMoyenne(), agregat.getNombre());
                }))
                .toList();
    }
}
