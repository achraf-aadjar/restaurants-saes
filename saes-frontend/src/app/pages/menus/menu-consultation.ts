import {
  afterNextRender,
  Component,
  computed,
  inject,
  Injector,
  LOCALE_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { periodeEnLettres, plagesEnLettres } from '../../core/date.util';
import { motifErreur } from '../../core/erreur.util';
import { CategoriePlat, MenuDto, PlatResume, RestaurantSummary } from '../../core/models';
import { MenuService } from '../../core/menu.service';
import { NotePlatService } from '../../core/note-plat.service';
import { PanierService } from '../../core/panier.service';
import { ToastService } from '../../core/toast.service';
import { CompteurQuantite } from '../../shared/compteur-quantite';
import { IconeCategorie } from '../../shared/icone-categorie';
import { MontantPipe } from '../../shared/montant.pipe';
import { NotationPlat } from '../../shared/notation-plat';
import { PhotoPlat } from '../../shared/photo-plat';
import { RefusVisible } from '../../shared/refus-visible';

const ORDRE_CATEGORIES: CategoriePlat[] = ['ENTREE', 'PLAT_PRINCIPAL', 'DESSERT', 'BOISSON'];
const LIBELLES_CATEGORIES: Record<CategoriePlat, string> = {
  ENTREE: 'Entrées',
  PLAT_PRINCIPAL: 'Plats principaux',
  DESSERT: 'Desserts',
  BOISSON: 'Boissons',
};

interface GroupeCategorie {
  categorie: CategoriePlat;
  libelle: string;
  plats: PlatResume[];
}

interface MenuAffiche {
  menu: MenuDto;
  periode: string;
  groupes: GroupeCategorie[];
}

function grouperParCategorie(plats: PlatResume[]): GroupeCategorie[] {
  return ORDRE_CATEGORIES.map((categorie) => ({
    categorie,
    libelle: LIBELLES_CATEGORIES[categorie],
    plats: plats.filter((plat) => plat.categorie === categorie),
  })).filter((groupe) => groupe.plats.length > 0);
}

/**
 * Consulter les menus (cahier des charges §4.2, accessible sans compte) et
 * remplir le panier pour Passer une commande en ligne (§4.3). Chaque menu en
 * vigueur est affiche avec son nom, ses dates et ses plats actifs, ranges par
 * categorie. « Ajouter » met un plat dans le panier ; la carte montre alors sa
 * quantite (− n +) et un contour rouge. Le panier lui-meme s'ouvre depuis
 * le bouton « Panier » de l'en-tete (voir PanneauPanier).
 */
@Component({
  selector: 'app-menu-consultation',
  imports: [
    CompteurQuantite,
    IconeCategorie,
    MontantPipe,
    NotationPlat,
    PhotoPlat,
    RefusVisible,
    RouterLink,
  ],
  templateUrl: './menu-consultation.html',
  styleUrl: './menu-consultation.scss',
})
export class MenuConsultation {
  private readonly menuService = inject(MenuService);
  private readonly notePlatService = inject(NotePlatService);
  private readonly injector = inject(Injector);
  private readonly locale = inject(LOCALE_ID);
  protected readonly auth = inject(AuthService);
  protected readonly panier = inject(PanierService);
  private readonly toast = inject(ToastService);

  protected readonly restaurants = signal<RestaurantSummary[]>([]);
  protected readonly restaurantSelectionne = this.menuService.restaurantConsulte;
  protected readonly menus = signal<MenuDto[]>([]);
  protected readonly chargement = signal(false);
  protected readonly erreur = signal<string | null>(null);

  protected readonly menusAffiches = computed<MenuAffiche[]>(() =>
    this.menus().map((menu) => ({
      menu,
      periode: periodeEnLettres(menu.dateDebut, menu.dateFin, this.locale),
      groupes: grouperParCategorie(menu.plats),
    })),
  );

  /**
   * Identite du restaurant dont on lit la carte : son nom, son adresse, ses
   * horaires du jour et s'il est ouvert. Le client doit savoir OU il commande
   * et jusqu'a quelle heure, sur la page meme ou il remplit son panier, sans
   * avoir a redescendre au pied de page.
   */
  protected readonly horairesDuJour = computed(() =>
    plagesEnLettres(this.restaurantSelectionne()?.horairesDuJour),
  );

  /** Les visiteurs et les clients peuvent remplir leur panier. */
  protected readonly vueClient = computed(
    () => !this.auth.estConnecte() || this.auth.aLeRole('CLIENT'),
  );

  /** Noter un plat (extension hors cahier des charges) : seul un client connecte le peut. */
  protected readonly peutNoter = computed(() => this.auth.estConnecte() && this.auth.aLeRole('CLIENT'));
  protected readonly mesNotes = signal<Record<number, number>>({});

  constructor() {
    this.chargement.set(true);
    this.menuService.restaurants().subscribe({
      next: (restaurants) => {
        this.restaurants.set(restaurants);
        // Le restaurant du panier d'abord : on retrouve ses plats.
        const restaurant =
          restaurants.find((r) => r.id === this.panier.restaurantId()) ?? restaurants[0];
        if (restaurant) {
          this.selectionner(restaurant);
        } else {
          this.chargement.set(false);
        }
      },
      error: (err) => {
        this.chargement.set(false);
        this.erreur.set(motifErreur(err, 'Impossible de charger les restaurants'));
      },
    });
  }

  protected selectionner(restaurant: RestaurantSummary): void {
    this.restaurantSelectionne.set(restaurant);
    this.chargement.set(true);
    this.erreur.set(null);
    this.menuService.menusEnVigueur(restaurant.id).subscribe({
      next: (menus) => {
        this.menus.set(menus);
        this.chargement.set(false);
        this.panier.actualiser(
          restaurant.id,
          menus.flatMap((m) => m.plats),
        );
        if (this.peutNoter()) {
          const platIds = menus.flatMap((m) => m.plats.map((p) => p.id));
          if (platIds.length > 0) {
            this.notePlatService
              .mesNotes(platIds)
              .subscribe({ next: (notes) => this.mesNotes.set(notes) });
          }
        }
      },
      error: (err) => {
        this.chargement.set(false);
        this.erreur.set(motifErreur(err, 'Impossible de charger les menus'));
      },
    });
  }

  /** Note d'un plat donnee par le client connecte, s'il en a deja mis une. */
  protected maNote(plat: PlatResume): number | null {
    return this.mesNotes()[plat.id] ?? null;
  }

  /** Clic sur une etoile : enregistre la note, puis rafraichit la moyenne affichee sans recharger la page. */
  protected noter(plat: PlatResume, valeur: number): void {
    this.notePlatService.noter(plat.id, valeur).subscribe({
      next: (resultat) => {
        this.mesNotes.update((notes) => ({ ...notes, [plat.id]: resultat.note }));
        this.menus.update((menus) =>
          menus.map((m) => ({
            ...m,
            plats: m.plats.map((p) =>
              p.id === plat.id
                ? { ...p, moyenneNote: resultat.moyenneNote, nombreNotes: resultat.nombreNotes }
                : p,
            ),
          })),
        );
      },
      error: (err) => this.toast.afficher(motifErreur(err, 'Impossible d’enregistrer la note')),
    });
  }

  /**
   * « Ajouter » : le plat entre dans le panier. Le panier n'a qu'un restaurant
   * a la fois ; s'il contient deja des plats d'un autre, on demande avant de
   * le vider. Le bouton laisse place au compteur : le focus passe sur son « + ».
   */
  protected ajouter(plat: PlatResume, carte: HTMLElement): void {
    const restaurant = this.restaurantSelectionne();
    if (!restaurant) return;
    const autre = this.panier.restaurantId();
    if (autre !== null && autre !== restaurant.id && this.panier.lignes().length > 0) {
      const nomAutre = this.restaurants().find((r) => r.id === autre)?.nom ?? 'un autre restaurant';
      const vider = window.confirm(
        `Votre panier contient des plats de ${nomAutre}. Le vider pour commander ici ?`,
      );
      if (!vider) return;
    }
    this.panier.ajouter(plat, restaurant.id);
    this.toast.afficher(`${plat.nom} ajouté au panier`, {
      libelle: 'Voir le panier',
      executer: () => this.panier.ouvert.set(true),
    });
    this.focusDans(carte, 'app-compteur-quantite button:last-of-type');
  }

  /** « − » sur la carte : a zero, le compteur redevient « Ajouter », qui prend le focus. */
  protected retirer(plat: PlatResume, carte: HTMLElement): void {
    this.panier.retirer(plat);
    if (this.panier.quantite(plat.id) === 0) this.focusDans(carte, '.btn-ajouter');
  }

  /** Quantite sur la carte : celle du panier, s'il est de ce restaurant. */
  protected quantite(plat: PlatResume): number {
    return this.panier.restaurantId() === this.restaurantSelectionne()?.id
      ? this.panier.quantite(plat.id)
      : 0;
  }

  /** Apres le rendu, le focus va au bouton voulu de la carte du plat. */
  /** Fait defiler la page jusqu'a une categorie du menu (puces sous le titre). */
  protected allerALaCategorie(menuId: number, categorie: CategoriePlat): void {
    document
      .getElementById(`cat-${menuId}-${categorie}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private focusDans(carte: HTMLElement, selecteur: string): void {
    afterNextRender(() => carte.querySelector<HTMLElement>(selecteur)?.focus(), {
      injector: this.injector,
    });
  }
}
