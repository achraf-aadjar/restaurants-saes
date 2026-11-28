import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, Observable, of, tap, timeout } from 'rxjs';

import {
  AuthResponse,
  CompteUpdateRequest,
  GoogleAuthRequest,
  InscriptionRequest,
  LoginRequest,
  Role,
  Utilisateur,
} from './models';

/** L’identité est gardée en mémoire. Le navigateur envoie le cookie de session à l’API. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly userSignal = signal<Utilisateur | null>(null);

  readonly utilisateur = this.userSignal.asReadonly();
  readonly estConnecte = computed(() => this.userSignal() !== null);

  restaurerSession(): Observable<Utilisateur | null> {
    // Supprime les traces des versions qui stockaient le jeton dans le navigateur.
    try {
      localStorage.removeItem('saes_token');
      localStorage.removeItem('saes_user');
    } catch {
      // Le stockage peut être désactivé par le navigateur.
    }
    return this.http.get<Utilisateur>('/api/me').pipe(
      timeout(5000),
      catchError(() => of(null)),
      tap((utilisateur) => this.userSignal.set(utilisateur)),
    );
  }

  aLeRole(role: Role): boolean {
    return this.userSignal()?.roles.includes(role) ?? false;
  }

  inscrire(request: InscriptionRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register', request)
      .pipe(tap((reponse) => this.enregistrerSession(reponse)));
  }

  authentifier(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', request)
      .pipe(tap((reponse) => this.enregistrerSession(reponse)));
  }

  authentifierAvecGoogle(request: GoogleAuthRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/google', request)
      .pipe(tap((reponse) => this.enregistrerSession(reponse)));
  }

  modifierCompte(request: CompteUpdateRequest): Observable<Utilisateur> {
    return this.http
      .put<Utilisateur>('/api/me', request)
      .pipe(tap((utilisateur) => this.userSignal.set(utilisateur)));
  }

  supprimerCompte(): Observable<void> {
    return this.http.delete<void>('/api/me').pipe(tap(() => this.oublierSession()));
  }

  deconnecter(): Observable<void> {
    return this.http.post<void>('/api/auth/logout', null).pipe(tap(() => this.oublierSession()));
  }

  oublierSession(): void {
    this.userSignal.set(null);
  }

  private enregistrerSession(reponse: AuthResponse): void {
    this.userSignal.set(reponse.utilisateur);
  }
}
