import { Quartier } from '../api/modeles';

function annonces(q: Quartier): number {
  return q.stats ? q.stats.mois.count + q.stats.nuit.count : 0;
}

/** Les quartiers de la carte, du plus fourni au moins fourni (annonces au mois et à la nuit), à égalité par nom. */
export function quartiersPopulaires(quartiers: Quartier[], n = 8): Quartier[] {
  return quartiers
    .filter((q) => q.map !== null && q.parent === null)
    .sort((a, b) => annonces(b) - annonces(a) || a.name.localeCompare(b.name, 'fr'))
    .slice(0, n);
}

/** Pour chercher un quartier sans tenir compte des accents ni des majuscules. */
export function sansAccents(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}
