import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let serveur: HttpTestingController;

  function demarrer(connecte: boolean): void {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    serveur = TestBed.inject(HttpTestingController);
    if (connecte) {
      TestBed.inject(AuthService).restaurerSession().subscribe();
      serveur.expectOne('/api/me').flush({ id: 1, roles: ['CLIENT'] });
    }
  }

  afterEach(() => serveur.verify());

  it('marque les requêtes d’écriture vers l’API, y compris la connexion', () => {
    demarrer(false);

    http.post('/api/auth/login', {}).subscribe();

    const requete = serveur.expectOne('/api/auth/login').request;
    expect(requete.headers.get('X-SAES-Session')).toBe('browser');
    expect(requete.headers.has('Authorization')).toBe(false);
  });

  it('ne marque pas les requêtes hors de l’API', () => {
    demarrer(true);

    http.post('https://exemple.com/donnees', {}).subscribe();

    expect(
      serveur.expectOne('https://exemple.com/donnees').request.headers.has('X-SAES-Session'),
    ).toBe(false);
  });

  it('la restauration de session ne redirige pas un visiteur anonyme', () => {
    demarrer(false);
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigate');

    TestBed.inject(AuthService).restaurerSession().subscribe();
    serveur.expectOne('/api/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(navigation).not.toHaveBeenCalled();
  });

  it('un jeton refuse (401) deconnecte et renvoie vers la page de connexion', () => {
    demarrer(true);
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    http.get('/api/me').subscribe({ error: () => undefined });
    serveur.expectOne('/api/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(TestBed.inject(AuthService).estConnecte()).toBe(false);
    expect(navigation).toHaveBeenCalledWith(['/connexion'], { queryParams: { retour: '/' } });
  });

  it('un refus de role (403) ne deconnecte pas', () => {
    demarrer(true);

    http.get('/api/gerant/plats').subscribe({ error: () => undefined });
    serveur.expectOne('/api/gerant/plats').flush(null, { status: 403, statusText: 'Forbidden' });

    expect(TestBed.inject(AuthService).estConnecte()).toBe(true);
  });
});
