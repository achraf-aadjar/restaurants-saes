import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { AuthService } from './core/auth.service';

import { authGuard, equipeGuard, roleGuard, vitrineGuard } from './core/auth.guard';

export const routes: Routes = [
  // Le personnel et l'administrateur arrivent sur leur premiere fonction ; le
  // client et le visiteur arrivent sur la vitrine.
  {
    path: '',
    pathMatch: 'full',
    canActivate: [vitrineGuard],
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: 'traiteur',
    loadComponent: () => import('./pages/traiteur/traiteur').then((m) => m.Traiteur),
  },
  {
    path: 'menus',
    loadComponent: () => import('./pages/menus/menu-consultation').then((m) => m.MenuConsultation),
  },
  {
    path: 'connexion',
    loadComponent: () => import('./pages/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'equipe/connexion',
    data: { equipe: true },
    loadComponent: () => import('./pages/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'equipe',
    canActivate: [equipeGuard],
    loadComponent: () => import('./pages/equipe/equipe').then((m) => m.Equipe),
  },
  {
    path: 'inscription',
    loadComponent: () => import('./pages/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'mon-compte',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/account/mon-compte').then((m) => m.MonCompte),
  },
  {
    path: 'confidentialite',
    loadComponent: () =>
      import('./pages/confidentialite/confidentialite').then((m) => m.Confidentialite),
  },
  {
    path: 'mes-commandes',
    canActivate: [roleGuard('CLIENT')],
    loadComponent: () => import('./pages/mes-commandes/mes-commandes').then((m) => m.MesCommandes),
  },
  {
    path: 'mes-reservations',
    canActivate: [roleGuard('CLIENT')],
    loadComponent: () =>
      import('./pages/mes-reservations/mes-reservations').then((m) => m.MesReservations),
  },
  // Administration (cahier des charges §4.7) : comptes et restaurants, dans le
  // meme cadre que le personnel. Son historique ne porte que sur ce domaine.
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/choix' },
  // A sa connexion, l'administrateur choisit le restaurant qu'il veut voir ; sa
  // fiche ouvre TOUT ce que le gerant de CE restaurant voit (plats, menus,
  // stocks, reservations, commandes en cours, rapports, statistiques,
  // recommandations) plus ses informations, en lecture seule.
  // Cahier des charges revise : l'administrateur voit le meme contenu que le
  // gerant ; les ecritures restent au gerant.
  {
    path: 'admin/choix',
    canActivate: [roleGuard('ADMINISTRATEUR')],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/admin/choix/choix-restaurant').then((m) => m.ChoixRestaurant),
      },
      {
        path: ':restaurantId',
        loadComponent: () =>
          import('./pages/admin/supervision/supervision-restaurant').then(
            (m) => m.SupervisionRestaurant,
          ),
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./pages/admin/supervision/vue-ensemble').then((m) => m.VueEnsemble),
          },
          {
            path: 'statistiques',
            loadComponent: () =>
              import('./pages/gerant/statistiques-ventes').then((m) => m.GerantStatistiquesVentes),
          },
          {
            path: 'rapports',
            loadComponent: () =>
              import('./pages/gerant/rapports-financiers').then((m) => m.GerantRapportsFinanciers),
          },
          {
            path: 'stocks',
            loadComponent: () => import('./pages/gerant/stocks').then((m) => m.GerantStocks),
          },
          {
            path: 'recommandations',
            loadComponent: () =>
              import('./pages/gerant/recommandations').then((m) => m.GerantRecommandations),
          },
          {
            path: 'plats',
            loadComponent: () => import('./pages/gerant/plats').then((m) => m.GerantPlats),
          },
          {
            path: 'menus',
            loadComponent: () => import('./pages/gerant/menus').then((m) => m.GerantMenus),
          },
          {
            path: 'reservations',
            loadComponent: () =>
              import('./pages/gerant/reservations').then((m) => m.GerantReservations),
          },
          {
            path: 'commandes',
            loadComponent: () =>
              import('./pages/gerant/commandes-abandon').then((m) => m.CommandesAbandon),
          },
          {
            path: 'informations',
            loadComponent: () =>
              import('./pages/admin/supervision/informations').then((m) => m.Informations),
          },
        ],
      },
    ],
  },
  {
    path: 'admin/utilisateurs',
    canActivate: [roleGuard('ADMINISTRATEUR')],
    loadComponent: () => import('./pages/admin/users/users-list').then((m) => m.UsersList),
  },
  {
    path: 'admin/restaurants',
    canActivate: [roleGuard('ADMINISTRATEUR')],
    loadComponent: () =>
      import('./pages/admin/restaurants/restaurants-list').then((m) => m.RestaurantsList),
  },
  {
    path: 'admin/journal',
    canActivate: [roleGuard('ADMINISTRATEUR')],
    loadComponent: () => import('./pages/admin/journal/journal').then((m) => m.Journal),
  },
  {
    path: 'serveur/prendre-commande',
    canActivate: [roleGuard('SERVEUR')],
    loadComponent: () => import('./pages/serveur/prendre-commande').then((m) => m.PrendreCommande),
  },
  {
    path: 'serveur/commandes/:id/modifier',
    canActivate: [roleGuard('SERVEUR')],
    loadComponent: () => import('./pages/serveur/prendre-commande').then((m) => m.PrendreCommande),
  },
  {
    path: 'serveur/commandes',
    canActivate: [roleGuard('SERVEUR')],
    loadComponent: () =>
      import('./pages/serveur/commandes-en-attente').then((m) => m.CommandesEnAttente),
  },
  {
    path: 'serveur/occupation',
    canActivate: [roleGuard('SERVEUR')],
    loadComponent: () =>
      import('./pages/serveur/occupation-tables').then((m) => m.OccupationTables),
  },
  {
    path: 'cuisine/preparation',
    canActivate: [roleGuard('CUISINIER')],
    loadComponent: () => import('./pages/cuisine/cuisine').then((m) => m.Cuisine),
  },
  {
    path: 'cuisine/rupture',
    canActivate: [roleGuard('CUISINIER')],
    loadComponent: () => import('./pages/cuisine/signaler-rupture').then((m) => m.SignalerRupture),
  },
  {
    path: 'gerant/commandes',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () => import('./pages/gerant/commandes-abandon').then((m) => m.CommandesAbandon),
  },
  {
    path: 'gerant/plats',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () => import('./pages/gerant/plats').then((m) => m.GerantPlats),
  },
  {
    path: 'gerant/menus',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () => import('./pages/gerant/menus').then((m) => m.GerantMenus),
  },
  {
    path: 'gerant/stocks',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () => import('./pages/gerant/stocks').then((m) => m.GerantStocks),
  },
  {
    path: 'gerant/reservations',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () => import('./pages/gerant/reservations').then((m) => m.GerantReservations),
  },
  {
    path: 'gerant/recommandations',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () =>
      import('./pages/gerant/recommandations').then((m) => m.GerantRecommandations),
  },
  {
    path: 'gerant/rapports-financiers',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () =>
      import('./pages/gerant/rapports-financiers').then((m) => m.GerantRapportsFinanciers),
  },
  {
    path: 'gerant/statistiques-ventes',
    canActivate: [roleGuard('GERANT')],
    loadComponent: () =>
      import('./pages/gerant/statistiques-ventes').then((m) => m.GerantStatistiquesVentes),
  },
  {
    path: 'caissier/ouvrir',
    canActivate: [roleGuard('CAISSIER')],
    loadComponent: () => import('./pages/caissier/ouvrir-caisse').then((m) => m.OuvrirCaisse),
  },
  {
    path: 'caissier/encaisser',
    canActivate: [roleGuard('CAISSIER')],
    loadComponent: () =>
      import('./pages/caissier/encaisser-commande').then((m) => m.EncaisserCommande),
  },
  {
    path: 'caissier/cloturer',
    canActivate: [roleGuard('CAISSIER')],
    loadComponent: () => import('./pages/caissier/cloturer-caisse').then((m) => m.CloturerCaisse),
  },
  { path: '**', redirectTo: 'menus' },
];
