import { isPlatformServer } from '@angular/common';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID, REQUEST_CONTEXT } from '@angular/core';
import { catchError, throwError, timeout } from 'rxjs';
import { API_BASE } from '../config';
import { erreurDepuis } from './erreurs';

/** Sur le serveur, une page ne doit pas attendre l'API plus longtemps. */
const DELAI_SERVEUR_MS = 4000;

/** Les GET qui ont besoin du cookie de session. */
const PREFIXES_PRIVES = ['/bailleur/', '/equipe/', '/auth/'];

/** Le chemin après l'adresse de l'API, ou null pour une autre adresse. */
function cheminApi(url: string, base: string): string | null {
  if (url === base) {
    return '';
  }
  const suite = url.charAt(base.length);
  return url.startsWith(base) && (suite === '/' || suite === '?') ? url.slice(base.length) : null;
}

function estGetPrive(chemin: string): boolean {
  const sansRequete = chemin.split('?')[0];
  return sansRequete === '/moi' || sansRequete.startsWith('/moi/') || PREFIXES_PRIVES.some((p) => sansRequete.startsWith(p));
}

/** Toute erreur devient une ErreurApi. */
export const erreursInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(catchError((e: unknown) => throwError(() => erreurDepuis(e))));

/** Sur le serveur : l'adresse du visiteur pour les limites de débit de l'API, et 4 secondes au plus. */
export const serveurInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isPlatformServer(inject(PLATFORM_ID))) {
    return next(req);
  }
  const contexte = inject(REQUEST_CONTEXT, { optional: true }) as { ip?: string | null } | null;
  const ip = contexte?.ip;
  const versApi = cheminApi(req.url, inject(API_BASE)) !== null;
  const requete = ip && versApi ? req.clone({ setHeaders: { 'X-Forwarded-For': ip } }) : req;
  return next(requete).pipe(timeout(DELAI_SERVEUR_MS));
};

/** Le cookie de session, seulement vers l'API, et seulement là où il sert. */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const chemin = cheminApi(req.url, inject(API_BASE));
  const avecCookie = chemin !== null && (req.method !== 'GET' || estGetPrive(chemin));
  return next(req.withCredentials === avecCookie ? req : req.clone({ withCredentials: avecCookie }));
};
