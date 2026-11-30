import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { motifErreur } from '../../../core/erreur.util';
import { GerantCommandeService } from '../../../core/gerant-commande.service';
import { GerantRapportService } from '../../../core/gerant-rapport.service';
import { GerantReservationService } from '../../../core/gerant-reservation.service';
import { GerantStatistiquesService } from '../../../core/gerant-statistiques.service';
import { GerantStockService } from '../../../core/gerant-stock.service';
import { enFrancsCourt } from '../../../core/montant.util';
import {
  CommandeDto,
  IngredientDto,
  RapportFinancierDto,
  ReservationGerantDto,
  StatistiquesVentesDto,
} from '../../../core/models';
import { restaurantSupervise } from '../../../core/supervision';
import { ChiffreCle } from '../../../shared/chiffre-cle';
import { Graphique, SerieGraphique } from '../../../shared/graphique';
import { MontantPipe } from '../../../shared/montant.pipe';
import { RefusVisible } from '../../../shared/refus-visible';

function jour(decalage: number): string {
  const date = new Date();
  date.setDate(date.getDate() - decalage);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Vue d'ensemble d'un restaurant pour l'administrateur : les chiffres des
 * trente derniers jours, l'etat des stocks, et ce qui se passe en ce moment
 * dans la salle (commandes en cours, reservations a venir).
 *
 * Ce sont les memes services que ceux du gerant, en lecture seule : les deux
 * voient donc exactement les memes nombres. Le gerant lit ces deux derniers
 * sur ses pages « Commandes » et « Reservations » ; ils sont resumes ici pour
 * que l'administrateur voie d'un coup d'oeil l'activite du restaurant.
 */
@Component({
  selector: 'app-supervision-vue-ensemble',
  imports: [ChiffreCle, DatePipe, Graphique, MontantPipe, RefusVisible, RouterLink],
  templateUrl: './vue-ensemble.html',
  styleUrl: './vue-ensemble.scss',
})
export class VueEnsemble {
  private readonly statistiquesService = inject(GerantStatistiquesService);
  private readonly rapportService = inject(GerantRapportService);
  private readonly stockService = inject(GerantStockService);
  private readonly commandeService = inject(GerantCommandeService);
  private readonly reservationService = inject(GerantReservationService);
  protected readonly restaurantId = restaurantSupervise();

  protected readonly debut = jour(29);
  protected readonly fin = jour(0);

  protected readonly statistiques = signal<StatistiquesVentesDto | null>(null);
  protected readonly rapport = signal<RapportFinancierDto | null>(null);
  protected readonly ingredients = signal<IngredientDto[]>([]);
  protected readonly commandes = signal<CommandeDto[]>([]);
  protected readonly reservations = signal<ReservationGerantDto[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);

  protected readonly enFrancs = enFrancsCourt;

  protected readonly totalEncaisse = computed(() =>
    (this.rapport()?.encaissementsParJour ?? []).reduce(
      (t, j) => t + j.montantEspeces + j.montantMobileMoney,
      0,
    ),
  );

  protected readonly enAlerte = computed(() => this.ingredients().filter((i) => i.alerte));

  protected readonly joursCourts = computed(() =>
    (this.rapport()?.encaissementsParJour ?? []).map((j) => {
      const [, mois, jourDuMois] = j.jour.split('-');
      return `${jourDuMois}/${mois}`;
    }),
  );

  protected readonly seriesEncaissements = computed<SerieGraphique[]>(() => {
    const jours = this.rapport()?.encaissementsParJour ?? [];
    return [
      { libelle: 'Espèces', valeurs: jours.map((j) => j.montantEspeces), serie: 1 },
      { libelle: 'Mobile Money', valeurs: jours.map((j) => j.montantMobileMoney), serie: 2 },
    ];
  });

  /** Les cinq plats qui ont rapporte le plus. */
  protected readonly meilleurs = computed(() =>
    [...(this.statistiques()?.parPlat ?? [])].sort((a, b) => b.montant - a.montant).slice(0, 5),
  );

  constructor() {
    forkJoin({
      statistiques: this.statistiquesService.consulter(this.debut, this.fin, this.restaurantId),
      rapport: this.rapportService.consulter(this.debut, this.fin, this.restaurantId),
      ingredients: this.stockService.lister(this.restaurantId),
      commandes: this.commandeService.commandesAbandonnables(this.restaurantId),
      reservations: this.reservationService.aVenir(this.restaurantId),
    }).subscribe({
      next: ({ statistiques, rapport, ingredients, commandes, reservations }) => {
        this.statistiques.set(statistiques);
        this.rapport.set(rapport);
        this.ingredients.set(ingredients);
        this.commandes.set(commandes);
        this.reservations.set(reservations);
        this.chargement.set(false);
      },
      error: (err) => {
        this.chargement.set(false);
        this.erreur.set(motifErreur(err, 'Impossible de charger la vue d’ensemble'));
      },
    });
  }
}
