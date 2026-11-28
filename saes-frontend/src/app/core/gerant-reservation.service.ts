import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ReservationGerantDto } from './models';
import { adresseSupervisee } from './supervision';

/**
 * Reservations a venir du restaurant du gerant, ou d'un restaurant supervise
 * par l'administrateur.
 */
@Injectable({ providedIn: 'root' })
export class GerantReservationService {
  private readonly http = inject(HttpClient);

  /** Sans restaurant : celles du gerant. Avec : la supervision, en lecture seule. */
  aVenir(restaurantId?: number | null): Observable<ReservationGerantDto[]> {
    return this.http.get<ReservationGerantDto[]>(adresseSupervisee('reservations', restaurantId));
  }
}
