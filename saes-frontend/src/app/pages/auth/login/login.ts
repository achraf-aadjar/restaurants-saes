import { HttpErrorResponse } from '@angular/common/http';
import { AuthPanneau } from '../auth-panneau';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth.service';
import { motifErreur } from '../../../core/erreur.util';
import { allerApresConnexion } from '../../../core/navigation';
import { FocusAuRendu } from '../../../shared/focus-au-rendu';
import { GoogleSignInButton } from '../../../shared/google-sign-in-button';
import { RefusVisible } from '../../../shared/refus-visible';

/**
 * S'authentifier (cahier des charges §4.1), avec en plus la connexion
 * Google. Le personnel arrive sur sa premiere fonction, le client sur les menus,
 * sauf s'il venait d'une page qui demandait un compte : il y retourne.
 */
@Component({
  selector: 'app-login',
  imports: [AuthPanneau, FormsModule, RouterLink, GoogleSignInButton, RefusVisible, FocusAuRendu],
  templateUrl: './login.html',
  styleUrl: '../auth.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly equipe = inject(ActivatedRoute).snapshot.data['equipe'] === true;

  protected email = '';
  protected motDePasse = '';
  protected code = '';
  protected readonly codeRequis = signal(false);
  protected readonly enCours = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly motDePasseVisible = signal(false);

  protected valider(): void {
    this.erreur.set(null);
    this.enCours.set(true);
    this.auth
      .authentifier({
        email: this.email,
        motDePasse: this.motDePasse,
        ...(this.equipe ? { equipe: true } : {}),
        ...(this.codeRequis() ? { code: this.code } : {}),
      })
      .subscribe({
        next: (reponse) => {
          this.enCours.set(false);
          allerApresConnexion(this.router, reponse.utilisateur);
        },
        error: (err) => {
          this.enCours.set(false);
          if (err instanceof HttpErrorResponse && err.status === 428) {
            this.codeRequis.set(true);
            return;
          }
          this.erreur.set(motifErreur(err, 'Connexion impossible'));
        },
      });
  }

  protected reinitialiserCode(): void {
    this.code = '';
    this.codeRequis.set(false);
  }

  protected connecterAvecGoogle(idToken: string): void {
    this.erreur.set(null);
    this.enCours.set(true);
    this.auth.authentifierAvecGoogle({ idToken }).subscribe({
      next: (reponse) => {
        this.enCours.set(false);
        allerApresConnexion(this.router, reponse.utilisateur);
      },
      error: (err) => {
        this.enCours.set(false);
        this.erreur.set(motifErreur(err, 'Connexion avec Google impossible'));
      },
    });
  }
}
