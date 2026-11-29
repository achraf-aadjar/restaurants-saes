import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { NoteEnregistree } from './models';

/** Noter un plat : extension hors cahier des charges, a la demande (tout client connecte). */
@Injectable({ providedIn: 'root' })
export class NotePlatService {
  private readonly http = inject(HttpClient);

  noter(platId: number, note: number): Observable<NoteEnregistree> {
    return this.http.put<NoteEnregistree>(`/api/plats/${platId}/note`, { note });
  }

  mesNotes(platIds: number[]): Observable<Record<number, number>> {
    const params = platIds.map((id) => `platIds=${id}`).join('&');
    return this.http.get<Record<number, number>>(`/api/plats/mes-notes?${params}`);
  }
}
