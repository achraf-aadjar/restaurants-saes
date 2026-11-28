import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { MenuGerantDto, MenuSaveRequest } from './models';
import { adresseSupervisee } from './supervision';

/**
 * Gerer les menus (cahier des charges §4.2), cote gerant.
 *
 * L'administrateur lit les menus d'un restaurant qu'il supervise par la meme
 * page : seule l'adresse change, et il n'a que la lecture.
 */
@Injectable({ providedIn: 'root' })
export class GerantMenuService {
  private readonly http = inject(HttpClient);

  /** Sans restaurant : ceux du gerant. Avec : la supervision, en lecture seule. */
  lister(restaurantId?: number | null): Observable<MenuGerantDto[]> {
    return this.http.get<MenuGerantDto[]>(adresseSupervisee('menus', restaurantId));
  }

  creer(request: MenuSaveRequest): Observable<MenuGerantDto> {
    return this.http.post<MenuGerantDto>('/api/gerant/menus', request);
  }

  modifier(id: number, request: MenuSaveRequest): Observable<MenuGerantDto> {
    return this.http.put<MenuGerantDto>(`/api/gerant/menus/${id}`, request);
  }
}
