import { TaillePhoto } from '../api/modeles';

function parLargeur(tailles: TaillePhoto[]): TaillePhoto[] {
  return [...tailles].sort((a, b) => a.w - b.w);
}

/** « a 400w, b 800w » pour l'attribut srcset, de la plus petite taille à la plus grande. */
export function srcset(tailles: TaillePhoto[]): string {
  return parLargeur(tailles)
    .map((t) => `${t.url} ${t.w}w`)
    .join(', ');
}

/** L'URL de la plus grande taille, pour les aperçus de partage ; null sans photo. */
export function plusGrande(tailles: TaillePhoto[]): string | null {
  return parLargeur(tailles).at(-1)?.url ?? null;
}

/** L'URL de la plus petite taille, le src des navigateurs qui ignorent srcset ; null sans photo. */
export function plusPetite(tailles: TaillePhoto[]): string | null {
  return parLargeur(tailles)[0]?.url ?? null;
}

/** Largeur minimale d'une photo d'annonce, la même que celle du back. */
export const LARGEUR_MIN_PHOTO = 400;

/**
 * Taille de la photo réduite avant l'envoi : la largeur ramenée à `max` au plus, proportions gardées ;
 * null sous 400 px de large.
 */
export function dimensionsCibles(largeur: number, hauteur: number, max = 1600): { largeur: number; hauteur: number } | null {
  if (largeur < LARGEUR_MIN_PHOTO) {
    return null;
  }
  if (largeur <= max) {
    return { largeur, hauteur };
  }
  return { largeur: max, hauteur: Math.round((hauteur * max) / largeur) };
}
