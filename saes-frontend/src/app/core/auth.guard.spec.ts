import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { authGuard, equipeGuard, roleGuard, vitrineGuard } from './auth.guard';
import { Role, Utilisateur } from './models';

function connecter(roles: Role[]): void {
  const utilisateur: Utilisateur = {
    id: 1,
    nom: 'Ba',
    prenom: 'Omar',
    email: 'omar@test.sn',
    telephone: null,
    profil: null,
    roles,
    restaurantId: 1,
    restaurantNom: 'Restaurant',
    estActif: true,
  };
  TestBed.inject(AuthService).restaurerSession().subscribe();
  TestBed.inject(HttpTestingController).expectOne('/api/me').flush(utilisateur);
}

function executer(garde: typeof authGuard, pageDemandee?: string): boolean | UrlTree {
  return TestBed.runInInjectionContext(() =>
    garde({} as ActivatedRouteSnapshot, { url: pageDemandee } as RouterStateSnapshot),
  ) as boolean | UrlTree;
}

function cheminDe(resultat: boolean | UrlTree): string | boolean {
  return resultat instanceof UrlTree ? TestBed.inject(Router).serializeUrl(resultat) : resultat;
}

describe('Gardes de navigation (droits d acces, qualite attendue 1)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('une page reservee renvoie vers la connexion sans compte', () => {
    expect(cheminDe(executer(authGuard))).toBe('/connexion');
    expect(cheminDe(executer(roleGuard('GERANT')))).toBe('/equipe/connexion');
  });

  it('la connexion équipe retient la page métier demandée', () => {
    expect(cheminDe(executer(roleGuard('GERANT'), '/gerant/stocks'))).toBe(
      '/equipe/connexion?retour=%2Fgerant%2Fstocks',
    );
  });

  it('le portail équipe est réservé aux rôles professionnels', () => {
    connecter(['CLIENT']);

    expect(cheminDe(executer(equipeGuard, '/equipe'))).toBe('/menus');
  });

  it('la connexion retient la page demandee, pour y revenir ensuite', () => {
    expect(cheminDe(executer(roleGuard('CLIENT'), '/mes-reservations?restaurant=1'))).toBe(
      '/connexion?retour=%2Fmes-reservations%3Frestaurant%3D1',
    );
  });

  it("un utilisateur connecte accede aux pages qui n'exigent pas de role", () => {
    connecter(['CLIENT']);

    expect(executer(authGuard)).toBe(true);
  });

  it('une page de role est refusee aux autres roles et renvoie a leur premiere fonction', () => {
    connecter(['SERVEUR']);

    expect(executer(roleGuard('SERVEUR'))).toBe(true);
    expect(cheminDe(executer(roleGuard('CAISSIER')))).toBe('/serveur/prendre-commande');
    expect(cheminDe(executer(roleGuard('ADMINISTRATEUR')))).toBe('/serveur/prendre-commande');
  });

  it('un client renvoye d une page du personnel arrive sur les menus', () => {
    connecter(['CLIENT']);

    expect(cheminDe(executer(roleGuard('GERANT')))).toBe('/menus');
  });

  it('un compte a plusieurs roles accede aux pages de chacun', () => {
    connecter(['GERANT', 'CAISSIER']);

    expect(executer(roleGuard('GERANT'))).toBe(true);
    expect(executer(roleGuard('CAISSIER'))).toBe(true);
    expect(cheminDe(executer(roleGuard('CUISINIER')))).toBe('/caissier/encaisser');
  });
});

describe('vitrineGuard (page d accueil)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  it('laisse la vitrine au visiteur', () => {
    expect(cheminDe(executer(vitrineGuard))).toBe(true);
  });

  it('laisse la vitrine au client', () => {
    connecter(['CLIENT']);
    expect(cheminDe(executer(vitrineGuard))).toBe(true);
  });

  it('renvoie le personnel vers sa premiere fonction', () => {
    connecter(['CUISINIER']);
    expect(cheminDe(executer(vitrineGuard))).toBe('/cuisine/preparation');
  });

  it("renvoie l'administrateur vers le choix du restaurant", () => {
    connecter(['ADMINISTRATEUR']);
    expect(cheminDe(executer(vitrineGuard))).toBe('/admin/choix');
  });
});
