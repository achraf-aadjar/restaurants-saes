import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { motifErreur } from '../../core/erreur.util';
import { GerantPlatService } from '../../core/gerant-plat.service';
import { GerantStockService } from '../../core/gerant-stock.service';
import { LIBELLES_CATEGORIES, SYMBOLES_UNITES } from '../../core/libelles';
import {
  CategoriePlat,
  IngredientDto,
  PlatGerantDto,
  PlatSaveRequest,
  RecetteLigneDto,
} from '../../core/models';
import { restaurantSupervise } from '../../core/supervision';
import { MontantPipe } from '../../shared/montant.pipe';
import { RefusVisible } from '../../shared/refus-visible';
import { SuiviFormulaire } from '../../shared/suivi-formulaire';

const CATEGORIES: CategoriePlat[] = ['ENTREE', 'PLAT_PRINCIPAL', 'DESSERT', 'BOISSON'];

/**
 * Gerer les plats (cahier des charges §4.2), cote gerant : creer, modifier,
 * desactiver ou reactiver les plats de son restaurant, avec leur recette (au
 * moins un ingredient).
 *
 * L'administrateur ouvre la meme page pour un restaurant qu'il supervise : la
 * liste et la recette de chaque plat s'y lisent, la fiche devient une fiche de
 * lecture, et aucune action d'ecriture n'est proposee.
 */
@Component({
  selector: 'app-gerant-plats',
  imports: [FormsModule, MontantPipe, RefusVisible],
  templateUrl: './plats.html',
  styleUrl: './plats.scss',
  host: { '(document:keydown.escape)': 'echap($event)' },
})
export class GerantPlats {
  private readonly gerantPlatService = inject(GerantPlatService);
  private readonly gerantStockService = inject(GerantStockService);

  protected readonly categories = CATEGORIES;
  protected readonly libellesCategories = LIBELLES_CATEGORIES;
  protected readonly symbolesUnites = SYMBOLES_UNITES;

  /** Restaurant supervise par l'administrateur : alors la page est en lecture seule. */
  protected readonly supervise = restaurantSupervise();
  /** Vrai en supervision : explicite, pour rester correct si un id de restaurant valait 0. */
  protected readonly estSupervise = this.supervise !== null;

  protected readonly plats = signal<PlatGerantDto[]>([]);
  protected readonly ingredients = signal<IngredientDto[]>([]);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<string | null>(null);
  protected readonly erreurFormulaire = signal<string | null>(null);
  protected readonly enregistrementEnCours = signal(false);
  protected readonly formulaireOuvert = signal(false);

  protected idEnEdition: number | null = null;
  protected nom = '';
  protected description = '';
  protected prix = 0;
  protected categorie: CategoriePlat = 'PLAT_PRINCIPAL';
  protected recette: RecetteLigneDto[] = [];

  private readonly suivi = new SuiviFormulaire();

  constructor() {
    this.charger();
  }

  private charger(): void {
    this.chargement.set(true);
    this.gerantPlatService.lister(this.supervise).subscribe({
      next: (plats) => {
        // L'API ne garantit pas l'ordre (il change apres une modification) : la
        // liste reste dans l'ordre de creation des plats.
        this.plats.set([...plats].sort((a, b) => a.id - b.id));
        this.chargement.set(false);
      },
      error: (err) => {
        this.chargement.set(false);
        this.erreur.set(motifErreur(err, 'Impossible de charger les plats'));
      },
    });
    this.gerantStockService
      .lister(this.supervise)
      .subscribe({ next: (ingredients) => this.ingredients.set(ingredients) });
  }

  protected ouvrirCreation(): void {
    if (this.formulaireOuvert() && this.idEnEdition === null) {
      this.fermer();
      return;
    }
    if (this.formulaireOuvert() && !this.suivi.peutFermer(this.etat())) return;
    this.idEnEdition = null;
    this.nom = '';
    this.description = '';
    this.prix = 0;
    this.categorie = 'PLAT_PRINCIPAL';
    this.recette = this.ingredients().length
      ? [{ ingredientId: this.ingredients()[0].id, quantiteNecessaire: 1 }]
      : [];
    this.erreurFormulaire.set(null);
    this.formulaireOuvert.set(true);
    this.suivi.ouvert(this.etat());
    this.amenerLaFiche();
  }

  /** Le plat dont la fiche est ouverte (ligne surlignee dans la liste). */
  protected estChoisi(plat: PlatGerantDto): boolean {
    return this.formulaireOuvert() && this.idEnEdition === plat.id;
  }

  /** Valeurs de la fiche : pour savoir si elle a été modifiée avant de la fermer. */
  private etat(): unknown {
    return [this.idEnEdition, this.nom, this.description, this.prix, this.categorie, this.recette];
  }

  /** « Annuler » : on renonce, sans question. */
  protected annuler(): void {
    this.formulaireOuvert.set(false);
    this.suivi.rendreFocus();
  }

  /** Échap ou second clic sur le plat : confirmation si la fiche a été modifiée. */
  protected fermer(): void {
    if (!this.formulaireOuvert()) return;
    // En lecture seule, il n'y a rien a perdre : la fiche se ferme sans question.
    if (!this.estSupervise && !this.suivi.peutFermer(this.etat())) return;
    this.annuler();
  }

  protected echap(event: Event): void {
    if (!event.defaultPrevented) this.fermer();
  }

  /**
   * La fiche defile avec la page (pas de defilement a part). On l'amene a
   * l'ecran quand elle n'y est pas : sous 1100 px, elle est sous la liste ; au-
   * dessus, elle est en haut a cote de la liste, hors de vue si l'on a clique un
   * plat bas dans une longue liste.
   */
  private amenerLaFiche(): void {
    setTimeout(() => {
      const fiche = document.querySelector('.panneau-plat');
      if (!fiche) return;
      const sousLaListe = window.matchMedia('(width < 68.75rem)').matches;
      if (sousLaListe || fiche.getBoundingClientRect().top < 0) {
        fiche.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  /**
   * Ouvre la fiche d'un plat : de modification pour le gerant, de lecture pour
   * l'administrateur qui supervise (la fiche n'a alors rien a retenir, donc
   * aucune question avant de la fermer).
   */
  protected ouvrirEdition(plat: PlatGerantDto): void {
    if (this.estChoisi(plat)) {
      this.fermer();
      return;
    }
    if (this.formulaireOuvert() && !this.estSupervise && !this.suivi.peutFermer(this.etat())) return;
    this.idEnEdition = plat.id;
    this.nom = plat.nom;
    this.description = plat.description ?? '';
    this.prix = plat.prix;
    this.categorie = plat.categorie;
    this.recette = plat.recette.map((l) => ({ ...l }));
    this.erreurFormulaire.set(null);
    this.formulaireOuvert.set(true);
    this.suivi.ouvert(this.etat());
    this.amenerLaFiche();
  }

  protected ajouterLigneRecette(): void {
    if (this.ingredients().length === 0) return;
    this.recette = [
      ...this.recette,
      { ingredientId: this.ingredients()[0].id, quantiteNecessaire: 1 },
    ];
  }

  protected retirerLigneRecette(index: number): void {
    this.recette = this.recette.filter((_, i) => i !== index);
  }

  protected enregistrer(): void {
    this.erreurFormulaire.set(null);
    if (this.recette.length === 0) {
      this.erreurFormulaire.set('La recette doit contenir au moins un ingrédient');
      return;
    }

    const request: PlatSaveRequest = {
      nom: this.nom,
      description: this.description || undefined,
      prix: this.prix,
      categorie: this.categorie,
      recette: this.recette.map((l) => ({
        ingredientId: l.ingredientId,
        quantiteNecessaire: l.quantiteNecessaire,
      })),
    };

    this.enregistrementEnCours.set(true);
    const appel = this.idEnEdition
      ? this.gerantPlatService.modifier(this.idEnEdition, request)
      : this.gerantPlatService.creer(request);

    appel.subscribe({
      next: () => {
        this.enregistrementEnCours.set(false);
        this.formulaireOuvert.set(false);
        this.charger();
      },
      error: (err) => {
        this.enregistrementEnCours.set(false);
        this.erreurFormulaire.set(motifErreur(err, 'Enregistrement impossible'));
      },
    });
  }

  protected changerActivation(plat: PlatGerantDto): void {
    const action = plat.estActif
      ? this.gerantPlatService.desactiver(plat.id)
      : this.gerantPlatService.activer(plat.id);
    action.subscribe({
      next: () => this.charger(),
      error: (err) => this.erreur.set(motifErreur(err, 'Action impossible')),
    });
  }

  protected nomIngredient(id: number): string {
    return this.ingredients().find((i) => i.id === id)?.nom ?? '';
  }

  /** Unite de l'ingredient, ecrite a cote de la quantite (ecran de reference 4). */
  protected symboleUnite(id: number): string {
    const unite = this.ingredients().find((i) => i.id === id)?.unite;
    return unite ? this.symbolesUnites[unite] : '';
  }

  /**
   * Largeur (en chiffres) de la case de quantité : ce qui est écrit plus un
   * demi-chiffre, pour que l'unité reste contre le nombre (« 150 g »). Un champ de
   * nombre ne s'ajuste pas tout seul à son contenu.
   */
  protected largeurQuantite(quantite: number | string | null | undefined): number {
    return Math.min(12, Math.max(2.5, String(quantite ?? '').length + 0.4));
  }
}
