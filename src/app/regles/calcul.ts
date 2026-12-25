import { joursEntre } from './dates';

/** Comme CalculPrix::NUITS_MAX dans le back. */
export const NUITS_MAX = 90;

export interface Entree {
  avance: number;
  caution: number;
  commission: number;
  total: number;
}

export interface Sejour {
  nuits: number;
  coutNuits: number;
  caution: number;
  total: number;
}

/** Ce qu'il faut payer pour entrer dans un logement au mois, comme CalculPrix::entree. */
export function calculerEntree(prixMois: number, avanceMois: number, cautionMois: number, commission: number | null): Entree {
  const avance = prixMois * avanceMois;
  const caution = prixMois * cautionMois;
  const frais = commission ?? 0;
  return { avance, caution, commission: frais, total: avance + caution + frais };
}

/** Les semaines pleines au prix de la semaine, le reste à la nuit sans dépasser une semaine (CalculPrix::coutNuits). */
export function coutNuits(nuits: number, prixNuit: number, prixSemaine: number | null): number {
  if (prixSemaine === null) {
    return nuits * prixNuit;
  }
  return Math.floor(nuits / 7) * prixSemaine + Math.min((nuits % 7) * prixNuit, prixSemaine);
}

/** Les nuits entre l'arrivée et le départ (jours AAAA-MM-JJ). */
export function nuitsEntre(arrivee: string, depart: string): number {
  return joursEntre(arrivee, depart);
}

/** Le coût d'un séjour ; null si le départ n'est pas après l'arrivée, au-delà de 90 nuits, ou si une date ne se lit pas. */
export function calculerSejour(
  prixNuit: number,
  prixSemaine: number | null,
  caution: number | null,
  arrivee: string,
  depart: string,
): Sejour | null {
  const nuits = nuitsEntre(arrivee, depart);
  if (!(nuits >= 1 && nuits <= NUITS_MAX)) {
    return null;
  }
  const cout = coutNuits(nuits, prixNuit, prixSemaine);
  const depot = caution ?? 0;
  return { nuits, coutNuits: cout, caution: depot, total: cout + depot };
}
