import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from './auth.service';
import { sectionsDe } from './navigation';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) {
    return next(req);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const utilisateur = auth.utilisateur();
  const mutation = req.method !== 'GET' && req.method !== 'HEAD';
  const requete = mutation ? req.clone({ setHeaders: { 'X-SAES-Session': 'browser' } }) : req;

  return next(requete).pipe(
    catchError((erreur: unknown) => {
      if (
        erreur instanceof HttpErrorResponse &&
        erreur.status === 401 &&
        !req.url.startsWith('/api/auth/') &&
        utilisateur &&
        auth.utilisateur() === utilisateur
      ) {
        const equipe = sectionsDe(utilisateur).length > 0;
        const retour = router.url;
        auth.oublierSession();
        router.navigate([equipe ? '/equipe/connexion' : '/connexion'], { queryParams: { retour } });
      }
      return throwError(() => erreur);
    }),
  );
};
