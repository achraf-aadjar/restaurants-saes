import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AuthService } from './auth.service';
import { AuthResponse, Utilisateur } from './models';

const CLIENT: Utilisateur = {
  id: 7,
  nom: 'Diop',
  prenom: 'Awa',
  email: 'awa@test.sn',
  telephone: null,
  profil: null,
  roles: ['CLIENT'],
  restaurantId: null,
  restaurantNom: null,
  estActif: true,
};

const REPONSE: AuthResponse = { token: null, utilisateur: CLIENT };

describe('AuthService', () => {
  let http: HttpTestingController;

  function creerService(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it("s'authentifier charge l'identité en mémoire", () => {
    const auth = creerService();

    auth.authentifier({ email: 'awa@test.sn', motDePasse: 'motdepasse123' }).subscribe();
    const requete = http.expectOne('/api/auth/login');
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toEqual({ email: 'awa@test.sn', motDePasse: 'motdepasse123' });
    requete.flush(REPONSE);

    expect(auth.estConnecte()).toBe(true);
    expect(localStorage.getItem('saes_token')).toBeNull();
    expect(auth.aLeRole('CLIENT')).toBe(true);
    expect(auth.aLeRole('GERANT')).toBe(false);
  });

  it('un refus du portail équipe laisse le client déconnecté', () => {
    const auth = creerService();
    const erreur = vi.fn();

    auth
      .authentifier({ email: CLIENT.email, motDePasse: 'motdepasse123', equipe: true })
      .subscribe({ error: erreur });
    const requete = http.expectOne('/api/auth/login');
    expect(requete.request.body.equipe).toBe(true);
    requete.flush({ motif: 'Accès réservé' }, { status: 403, statusText: 'Forbidden' });

    expect(erreur).toHaveBeenCalled();
    expect(auth.estConnecte()).toBe(false);
  });

  it("s'inscrire envoie le profil étudiant ou professeur", () => {
    const auth = creerService();

    auth
      .inscrire({
        nom: 'Sow',
        prenom: 'Ibou',
        email: 'ibou@test.sn',
        motDePasse: 'motdepasse123',
        profil: 'PROFESSEUR',
      })
      .subscribe();

    const requete = http.expectOne('/api/auth/register');
    expect(requete.request.body.profil).toBe('PROFESSEUR');
    requete.flush(REPONSE);
  });

  it("s'inscrire connecte directement le nouveau client", () => {
    const auth = creerService();

    auth
      .inscrire({
        nom: 'Diop',
        prenom: 'Awa',
        email: 'awa@test.sn',
        motDePasse: 'motdepasse123',
        profil: 'ETUDIANT',
      })
      .subscribe();
    http.expectOne('/api/auth/register').flush(REPONSE);

    expect(auth.utilisateur()?.email).toBe('awa@test.sn');
  });

  it('la connexion Google envoie le jeton Google au serveur, jamais directement accepte', () => {
    const auth = creerService();

    auth.authentifierAvecGoogle({ idToken: 'jeton-google' }).subscribe();
    const requete = http.expectOne('/api/auth/google');
    expect(requete.request.body).toEqual({ idToken: 'jeton-google' });
    requete.flush(REPONSE);

    expect(auth.estConnecte()).toBe(true);
  });

  it('une connexion refusee ne connecte personne', () => {
    const auth = creerService();

    auth
      .authentifier({ email: 'awa@test.sn', motDePasse: 'faux' })
      .subscribe({ error: () => undefined });
    http
      .expectOne('/api/auth/login')
      .flush(
        { motif: 'Adresse e-mail ou mot de passe incorrect' },
        { status: 401, statusText: 'Unauthorized' },
      );

    expect(auth.estConnecte()).toBe(false);
    expect(localStorage.getItem('saes_token')).toBeNull();
  });

  it('restaure la session serveur et efface les anciennes données locales', () => {
    localStorage.setItem('saes_token', 'ancien-jeton');
    localStorage.setItem('saes_user', JSON.stringify(CLIENT));
    const auth = creerService();

    auth.restaurerSession().subscribe();
    http.expectOne('/api/me').flush(CLIENT);

    expect(auth.utilisateur()).toEqual(CLIENT);
    expect(localStorage.getItem('saes_token')).toBeNull();
    expect(localStorage.getItem('saes_user')).toBeNull();
  });

  it('ne restaure pas une session que le serveur refuse', () => {
    const auth = creerService();

    auth.restaurerSession().subscribe();
    http.expectOne('/api/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(auth.estConnecte()).toBe(false);
  });

  it('demande au serveur de révoquer la session à la déconnexion', () => {
    const auth = creerService();
    auth.restaurerSession().subscribe();
    http.expectOne('/api/me').flush(CLIENT);

    auth.deconnecter().subscribe();
    const requete = http.expectOne('/api/auth/logout');
    expect(requete.request.method).toBe('POST');
    expect(auth.estConnecte()).toBe(true);
    requete.flush(null, { status: 204, statusText: 'No Content' });

    expect(auth.estConnecte()).toBe(false);
  });
});
