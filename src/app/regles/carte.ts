import { StatsOnglet } from '../api/modeles';
import { nombre } from './prix';

/** Le cadre de la carte sur ordinateur (colonne haute), avec preserveAspectRatio="xMidYMid meet" : les 13 quartiers. */
export const CADRE_LARGE = '115 -7 450 575';

/** Le cadre de la carte au téléphone (plus large que haut), avec preserveAspectRatio="xMidYMin meet" : les 13 quartiers. */
export const CADRE_ETROIT = '110 70 460 410';

/** La largeur d'une pastille, en unités de la carte : assez pour son texte en Figtree 13 gras, plus large quand elle est choisie. */
export function largeurPastille(texte: string, choisie: boolean): number {
  return Math.max(36, Math.round(texte.length * 7.6 + 14)) + (choisie ? 12 : 0);
}

export interface TextePastille {
  texte: string;
  /** prix : la médiane de l'onglet ; nombre : moins de 5 annonces, leur nombre. */
  genre: 'prix' | 'nombre';
}

/** Ce qu'affiche la pastille d'un quartier : la médiane si elle existe, sinon le nombre d'annonces, sinon rien. */
export function textePastille(stats: StatsOnglet | null | undefined, locale: string): TextePastille | null {
  if (!stats) {
    return null;
  }
  if (stats.median !== null) {
    return { texte: nombre(stats.median, locale), genre: 'prix' };
  }
  return stats.count > 0 ? { texte: nombre(stats.count, locale), genre: 'nombre' } : null;
}

/** Le cadre de la mini-carte de la fiche : une bande de la ville centrée sur le quartier. */
export function cadreMiniCarte(x: number, y: number): string {
  return `${x - 120} ${y - 57} 300 92`;
}
