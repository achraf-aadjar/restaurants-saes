import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ActionAvecVersionRequest, CommandeDto } from './models';
import { adresseSupervisee } from './supervision';

/**
 * Declarer une commande abandonnee (cahier des charges §4.3), cote gerant.
 *
 * L'administrateur voit la meme liste pour un restaurant qu'il supervise, sans
 * pouvoir declarer l'abandon : cette ecriture reste au gerant.
 */
@Injectable({ providedIn: 'root' })
export class GerantCommandeService {
  private readonly http = inject(HttpClient);

  /** Sans restaurant : celles du gerant. Avec : la supervision, en lecture seule. */
  commandesAbandonnables(restaurantId?: number | null): Observable<CommandeDto[]> {
    return this.http.get<CommandeDto[]>(adresseSupervisee('commandes', restaurantId));
  }

  declarerAbandonnee(id: number, request: ActionAvecVersionRequest): Observable<CommandeDto> {
    return this.http.put<CommandeDto>(`/api/gerant/commandes/${id}/abandonner`, request);
  }
}
