import { UrlMatcher, UrlSegment } from '@angular/router';

/** La ville d'une adresse ou d'une requête qui n'en dit aucune (conception 5.13). */
export const VILLE_PAR_DEFAUT = 'yaounde';
/** Son nom, tant que la liste des villes n'est pas venue. */
export const NOM_VILLE_PAR_DEFAUT = 'Yaoundé';

/** Le premier segment des pages du site : jamais lu comme une ville (le back refuse ces slugs pour une ville). */
export const SLUGS_RESERVES: readonly string[] = [
  'annonce',
  'recherche',
  'favoris',
  'compte',
  'publier',
  'equipe',
  'connexion',
  'conditions',
  'confidentialite',
  'comment-ca-marche',
  'email',
  'mot-de-passe',
  'c',
  'en',
];

/** La forme d'un slug de ville ou de quartier, comme dans une adresse. */
export const FORME_SLUG = /^[a-z0-9-]{1,60}$/;

/** Le chemin d'une page de quartier : /{ville}/{quartier}, la ville hors des slugs réservés. */
export function estCheminQuartier(morceaux: readonly string[]): boolean {
  if (morceaux.length !== 2) {
    return false;
  }
  const [ville, quartier] = morceaux;
  return FORME_SLUG.test(ville) && !SLUGS_RESERVES.includes(ville) && FORME_SLUG.test(quartier);
}

/** La route des pages de quartier, selon `estCheminQuartier`. */
export const villeQuartierMatcher: UrlMatcher = (segments: UrlSegment[]) =>
  estCheminQuartier(segments.map((s) => s.path)) ? { consumed: segments, posParams: { ville: segments[0], quartier: segments[1] } } : null;

/**
 * La clé de comparaison d'un nom de quartier, celle du back (QuartiersProposes::cle) : sans casse ni accents, œ et æ
 * écrits en deux lettres, sans espaces, tirets, apostrophes ni points. « Mvog-Ada  Nord » et « mvog ada nord » se
 * valent.
 */
export function cleQuartier(nom: string): string {
  return nom
    .replace(/[œŒ]/gu, 'oe')
    .replace(/[æÆ]/gu, 'ae')
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/['’‘ʼ`´\-‐‑‒–—―.\s]/gu, '');
}
