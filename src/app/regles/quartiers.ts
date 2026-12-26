import { Quartier } from '../api/modeles';

function annonces(q: Quartier): number {
  return q.stats ? q.stats.mois.count + q.stats.nuit.count : 0;
}

/** Les quartiers de la carte, du plus fourni au moins fourni (annonces au mois et à la nuit), à égalité par nom. */
export function quartiersPopulaires(quartiers: Quartier[], n = 8): Quartier[] {
  return quartiers
    .filter((q) => q.map !== null && q.parent === null)
    .sort((a, b) => annonces(b) - annonces(a) || ordreAlphabetique(a.name, b.name))
    .slice(0, n);
}

/** Pour chercher un quartier sans tenir compte des accents ni des majuscules. */
export function sansAccents(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}

/**
 * L'ordre alphabétique en français : accents et majuscules ignorés, l'espace et le trait d'union avant les lettres,
 * comme localeCompare(b, 'fr'), dont le premier appel construit un classement ICU qui coûte 10 ms pendant l'hydratation.
 * À égalité sans accents (Ekounou, Ékounou), le nom sans accent d'abord.
 */
export function ordreAlphabetique(a: string, b: string): number {
  const x = sansAccents(a);
  const y = sansAccents(b);
  if (x !== y) {
    return x < y ? -1 : 1;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}
