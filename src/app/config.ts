import { InjectionToken } from '@angular/core';

// Valeurs de production, si le build n'a pas fourni les « define » de angular.json.
const PRODUCTION = {
  api: 'https://api.bailleurnet.com/api/v1',
  site: 'https://bailleurnet.com',
  aideWhatsapp: '',
  googleClientId: '990431540249-3f13r1pt34sut8kkghtqtj53afeksocq.apps.googleusercontent.com',
};

/** Adresse de l'API, « …/api/v1 » sans « / » final. Le serveur de rendu la remplace par l'adresse interne. */
export const API_BASE = new InjectionToken<string>('API_BASE', {
  providedIn: 'root',
  factory: () => (typeof BN_API_URL !== 'undefined' ? BN_API_URL : PRODUCTION.api),
});

/** Adresse publique du site, pour les liens absolus (partage, balises canoniques). */
export const SITE_URL = new InjectionToken<string>('SITE_URL', {
  providedIn: 'root',
  factory: () => (typeof BN_SITE_URL !== 'undefined' ? BN_SITE_URL : PRODUCTION.site),
});

/** Numéro WhatsApp de l'aide, vide tant qu'il n'y en a pas. */
export const AIDE_WHATSAPP = new InjectionToken<string>('AIDE_WHATSAPP', {
  providedIn: 'root',
  factory: () => (typeof BN_AIDE_WHATSAPP !== 'undefined' ? BN_AIDE_WHATSAPP : PRODUCTION.aideWhatsapp),
});

/** Identifiant du site chez Google (« ID client OAuth »), vide tant qu'il n'y en a pas : sans lui, pas de bouton Google. */
export const GOOGLE_CLIENT_ID = new InjectionToken<string>('GOOGLE_CLIENT_ID', {
  providedIn: 'root',
  factory: () => (typeof BN_GOOGLE_CLIENT_ID !== 'undefined' ? BN_GOOGLE_CLIENT_ID : PRODUCTION.googleClientId),
});

/** Sur le serveur : l'API par le réseau interne si API_URL_INTERNE est donnée, sinon l'adresse publique. */
export function apiInterne(env: Record<string, string | undefined>, publique: string): string {
  const interne = env['API_URL_INTERNE']?.trim();
  return interne ? `${interne.replace(/\/+$/, '')}/api/v1` : publique;
}

/**
 * Pour HTTP_TRANSFER_CACHE_ORIGIN_MAP : le serveur appelle l'origine interne, le navigateur l'origine publique.
 * Les chemins sont les mêmes, donc le navigateur retrouve les réponses que le serveur a déjà reçues.
 */
export function carteOrigines(interne: string, publique: string): Record<string, string> {
  const de = new URL(interne).origin;
  const vers = new URL(publique).origin;
  return de === vers ? {} : { [de]: vers };
}
