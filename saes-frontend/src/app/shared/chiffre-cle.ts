import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Un chiffre clé d'un rapport : une pastille à icône, un grand nombre et sa
 * légende (écran de référence 5). La taille du nombre suit la largeur de la carte.
 *
 * Avec `lien`, la carte entière devient cliquable et mène à la page qui détaille
 * ce chiffre : la cible fait toute la carte, et non le seul petit lien du bas
 * (Fitts ; WCAG 2.5.8, cible d'au moins 24 px). Sans `lien`, la carte reste du
 * texte, sans rien qui suggère un clic.
 */
@Component({
  selector: 'app-chiffre-cle',
  imports: [RouterLink],
  templateUrl: './chiffre-cle.html',
  styleUrl: './chiffre-cle.scss',
})
export class ChiffreCle {
  /** Tracé de l'icône (24 × 24, au trait). */
  readonly icone = input.required<string>();
  readonly nombre = input.required<string | number>();
  readonly libelle = input.required<string>();
  /** Page qui détaille ce chiffre, en paramètres de `routerLink`. */
  readonly lien = input<unknown[] | string | null>(null);
}
