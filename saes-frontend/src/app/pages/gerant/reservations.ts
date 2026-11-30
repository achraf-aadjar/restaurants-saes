import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

import { motifErreur } from '../../core/erreur.util';
import { GerantReservationService } from '../../core/gerant-reservation.service';
import { ReservationGerantDto } from '../../core/models';
import { restaurantSupervise } from '../../core/supervision';

/**
 * Reservations a venir du restaurant : le gerant voit quelles tables sont
 * retenues et par qui, pour preparer la salle ou prevenir un client.
 *
 * L'administrateur ouvre la meme page pour un restaurant qu'il supervise.
 * Elle n'a aucune action : la lecture seule ne lui retire donc rien.
 */
@Component({
  selector: 'app-gerant-reservations',
  imports: [DatePipe],
  templateUrl: './reservations.html',
})
export class GerantReservations {
  private readonly gerantReservationService = inject(GerantReservationService);

  /** Restaurant supervise par l'administrateur, ou null pour le gerant. */
  protected readonly supervise = restaurantSupervise();
  /** Vrai en supervision : explicite, pour rester correct si un id de restaurant valait 0. */
  protected readonly estSupervise = this.supervise !== null;

  protected readonly reservations = signal<ReservationGerantDto[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);

  constructor() {
    this.gerantReservationService.aVenir(this.supervise).subscribe({
      next: (reservations) => {
        this.reservations.set(reservations);
        this.chargement.set(false);
      },
      error: (err) => {
        this.chargement.set(false);
        this.erreur.set(motifErreur(err, 'Impossible de charger les réservations'));
      },
    });
  }

  protected numeros(reservation: ReservationGerantDto): string {
    return reservation.tables.map((t) => `n° ${t.numero}`).join(', ');
  }
}
