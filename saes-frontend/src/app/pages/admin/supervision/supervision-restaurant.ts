import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AdminRestaurantService } from '../../../core/admin-restaurant.service';
import { motifErreur } from '../../../core/erreur.util';
import { RestaurantDto } from '../../../core/models';
import { RefusVisible } from '../../../shared/refus-visible';

/**
 * Fiche d'un restaurant pour l'administrateur : un en-tete (nom, etat, retour
 * au choix) et des onglets. Chaque onglet ouvre une page du gerant, en lecture
 * seule, ou la vue d'ensemble et les informations du restaurant.
 *
 * CAHIER DES CHARGES REVISE : l'administrateur voit TOUT ce que voit le gerant
 * du restaurant. Les onglets reprennent donc, dans le meme ordre que la barre
 * laterale du gerant, ses huit fonctions de consultation et de gestion. Les
 * ecritures (creer un plat, bouger un stock, declarer un abandon) restent au
 * gerant : les pages les masquent en supervision et l'API n'expose que des GET
 * sous /api/admin/restaurants/{id} (AdminSupervisionController).
 */
@Component({
  selector: 'app-supervision-restaurant',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, RefusVisible],
  templateUrl: './supervision-restaurant.html',
  styleUrl: './supervision-restaurant.scss',
})
export class SupervisionRestaurant {
  private readonly service = inject(AdminRestaurantService);

  protected readonly restaurant = signal<RestaurantDto | null>(null);
  protected readonly erreur = signal<string | null>(null);

  /** Dans l'ordre de la barre laterale du gerant, encadre par la vue d'ensemble
   * et les informations du restaurant, qui n'appartiennent qu'a cette fiche. */
  protected readonly onglets = [
    { lien: '.', libelle: "Vue d'ensemble", exact: true },
    { lien: 'plats', libelle: 'Plats', exact: false },
    { lien: 'menus', libelle: 'Menus', exact: false },
    { lien: 'stocks', libelle: 'Stocks', exact: false },
    { lien: 'reservations', libelle: 'Réservations', exact: false },
    { lien: 'commandes', libelle: 'Commandes en cours', exact: false },
    { lien: 'rapports', libelle: 'Rapports financiers', exact: false },
    { lien: 'statistiques', libelle: 'Statistiques de ventes', exact: false },
    { lien: 'recommandations', libelle: 'Approvisionnement', exact: false },
    { lien: 'informations', libelle: 'Informations et comptes', exact: false },
  ];

  protected readonly id = computed(() => {
    const valeur = this.route.snapshot.paramMap.get('restaurantId');
    return valeur === null ? null : Number(valeur);
  });

  private readonly route = inject(ActivatedRoute);

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('restaurantId'));
    this.service.consulter(id).subscribe({
      next: (restaurant) => this.restaurant.set(restaurant),
      error: (err) => this.erreur.set(motifErreur(err, 'Restaurant introuvable')),
    });
  }
}
