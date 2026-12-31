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

/** Les pages de quartier : /{ville}/{quartier}, la ville hors des slugs réservés. */
export const villeQuartierMatcher: UrlMatcher = (segments: UrlSegment[]) => {
  if (segments.length !== 2) {
    return null;
  }
  const [ville, quartier] = segments;
  if (!FORME_SLUG.test(ville.path) || SLUGS_RESERVES.includes(ville.path) || !FORME_SLUG.test(quartier.path)) {
    return null;
  }
  return { consumed: segments, posParams: { ville, quartier } };
};
