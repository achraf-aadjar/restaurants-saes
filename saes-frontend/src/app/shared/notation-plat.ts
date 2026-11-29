import { Component, input, output, signal } from '@angular/core';

/**
 * Noter un plat (extension hors cahier des charges, a la demande) : 5
 * etoiles. En lecture (interactif = false), elles montrent la moyenne du
 * plat. Pour un client connecte (interactif = true), elles deviennent des
 * boutons : la note du client est affichee, et un clic la change.
 */
@Component({
  selector: 'app-notation-plat',
  template: `
    <div class="notation" [class.interactif]="interactif()">
      @for (n of [1, 2, 3, 4, 5]; track n) {
        <button
          type="button"
          [disabled]="!interactif()"
          [class.pleine]="n <= (survol() ?? valeurAffichee())"
          (mouseenter)="survol.set(n)"
          (mouseleave)="survol.set(null)"
          (click)="choisir(n)"
          [attr.aria-label]="n + ' étoile' + (n > 1 ? 's' : '') + (interactif() ? ', noter ce plat' : '')"
        >
          ★
        </button>
      }
      @if (moyenneNote() !== null) {
        <span class="moyenne">{{ moyenneNote()!.toFixed(1) }} ({{ nombreNotes() }})</span>
      } @else {
        <span class="moyenne">Pas encore noté</span>
      }
    </div>
  `,
  styles: `
    .notation {
      display: inline-flex;
      align-items: center;
      gap: 0.15em;
    }

    button {
      border: none;
      background: none;
      padding: 0;
      font-size: 1.05rem;
      line-height: 1;
      color: var(--saes-bordure-forte);
      cursor: default;
    }

    .interactif button {
      cursor: pointer;

      &:focus-visible {
        outline: 2px solid var(--saes-vert);
        outline-offset: 2px;
        border-radius: 2px;
      }
    }

    button.pleine {
      color: var(--saes-jaune);
    }

    .moyenne {
      margin-left: 0.3em;
      font-size: 0.85rem;
      color: var(--saes-vert-attenue);
      white-space: nowrap;
    }
  `,
  host: { role: 'group', '[attr.aria-label]': "'Note du plat : ' + (moyenneNote() ?? 'aucune')" },
})
export class NotationPlat {
  readonly moyenneNote = input<number | null>(null);
  readonly nombreNotes = input(0);
  readonly maNote = input<number | null>(null);
  readonly interactif = input(false);
  readonly noter = output<number>();

  protected readonly survol = signal<number | null>(null);

  protected valeurAffichee(): number {
    return this.interactif() ? (this.maNote() ?? 0) : Math.round(this.moyenneNote() ?? 0);
  }

  protected choisir(n: number): void {
    if (this.interactif()) this.noter.emit(n);
  }
}
