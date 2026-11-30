import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PlatGerantDto, PlatSaveRequest } from './models';
import { adresseSupervisee } from './supervision';

/**
 * Gerer les plats (cahier des charges §4.2), cote gerant.
 *
 * L'administrateur lit les plats d'un restaurant qu'il supervise par la meme
 * page : seule l'adresse change, et il n'a que la lecture.
 */
@Injectable({ providedIn: 'root' })
export class GerantPlatService {
  private readonly http = inject(HttpClient);

  /** Sans restaurant : ceux du gerant. Avec : la supervision, en lecture seule. */
  lister(restaurantId?: number | null): Observable<PlatGerantDto[]> {
    return this.http.get<PlatGerantDto[]>(adresseSupervisee('plats', restaurantId));
  }

  creer(request: PlatSaveRequest): Observable<PlatGerantDto> {
    return this.http.post<PlatGerantDto>('/api/gerant/plats', request);
  }

  modifier(id: number, request: PlatSaveRequest): Observable<PlatGerantDto> {
    return this.http.put<PlatGerantDto>(`/api/gerant/plats/${id}`, request);
  }

  activer(id: number): Observable<PlatGerantDto> {
    return this.http.put<PlatGerantDto>(`/api/gerant/plats/${id}/activer`, {});
  }

  desactiver(id: number): Observable<PlatGerantDto> {
    return this.http.put<PlatGerantDto>(`/api/gerant/plats/${id}/desactiver`, {});
  }
}
