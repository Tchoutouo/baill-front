import { Comprehension, Filtres, Periode, TypeLogement } from '../api/modeles';
import { Params } from '@angular/router';
import { NUITS_MAX, nuitsEntre } from './calcul';
import { FORME_SLUG, VILLE_PAR_DEFAUT } from './villes';

/** Une recherche telle que l'adresse la porte : les filtres, la phrase tapée, ce que la phrase n'a pas permis de comprendre, la page. */
export interface Recherche {
  filtres: Filtres;
  q: string | null;
  nc: string | null;
  page: number;
}

export const FILTRES_VIDES: Filtres = {
  ville: VILLE_PAR_DEFAUT,
  periode: 'mois',
  type: null,
  meuble: null,
  quartier: [],
  min: null,
  max: null,
  equipements: [],
  arrivee: null,
  depart: null,
};

const TYPES: readonly TypeLogement[] = ['chambre', 'studio', 'appartement', 'maison'];
const SLUG = /^[a-z0-9-]{1,60}$/;
const CODE = /^[a-z_]{2,40}$/;
const ENTIER = /^\d{1,9}$/;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
/** Le plafond des prix accepté par l'API (min et max). */
const PRIX_MAX = 100_000_000;
const LISTE_MAX = 10;
const TEXTE_MAX = 200;

/** Une valeur de l'adresse ; une clé répétée (un tableau) ou autre chose qu'un texte ne compte pas. */
function texteBrut(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

function liste(v: unknown, motif: RegExp): string[] {
  const brut = texteBrut(v);
  if (brut === null) {
    return [];
  }
  const vus = new Set<string>();
  for (const morceau of brut.split(',')) {
    const valeur = morceau.trim();
    if (motif.test(valeur) && vus.size < LISTE_MAX) {
      vus.add(valeur);
    }
  }
  return [...vus];
}

function prix(v: unknown): number | null {
  const brut = texteBrut(v);
  if (brut === null || !ENTIER.test(brut)) {
    return null;
  }
  const n = Number(brut);
  return n <= PRIX_MAX ? n : null;
}

/** Coupé à 200 caractères (sans couper un emoji en deux), null si vide. */
function texte(v: unknown): string | null {
  const brut = texteBrut(v)?.trim();
  if (!brut) {
    return null;
  }
  return Array.from(brut).slice(0, TEXTE_MAX).join('').trim();
}

function jour(v: unknown): string | null {
  const brut = texteBrut(v);
  return brut !== null && JOUR.test(brut) ? brut : null;
}

/** Les filtres d'une adresse de résultats ; toute valeur bricolée est ignorée, jamais une erreur. */
export function rechercheDepuisParams(p: Record<string, string | undefined>): Recherche {
  const periode: Periode = p['periode'] === 'nuit' ? 'nuit' : 'mois';
  const type = TYPES.find((t) => t === p['type']) ?? null;
  const meuble = p['meuble'] === '1' ? true : p['meuble'] === '0' ? false : null;

  let min = prix(p['min']);
  let max = prix(p['max']);
  if (min !== null && max !== null && min > max) {
    min = max = null;
  }

  let arrivee = jour(p['arrivee']);
  let depart = jour(p['depart']);
  // nuitsEntre est NaN pour un jour qui n'existe pas (30 février) : la comparaison est alors fausse.
  const nuits = arrivee !== null && depart !== null ? nuitsEntre(arrivee, depart) : NaN;
  if (!(nuits >= 1 && nuits <= NUITS_MAX)) {
    arrivee = depart = null;
  }

  const brutePage = texteBrut(p['page']);
  const page = brutePage !== null && ENTIER.test(brutePage) && Number(brutePage) >= 1 ? Number(brutePage) : 1;

  const ville = texteBrut(p['ville']);
  return {
    filtres: {
      ville: ville !== null && FORME_SLUG.test(ville) ? ville : VILLE_PAR_DEFAUT,
      periode,
      type,
      meuble,
      quartier: liste(p['quartier'], SLUG),
      min,
      max,
      equipements: liste(p['equipements'], CODE),
      arrivee,
      depart,
    },
    q: texte(p['q']),
    nc: texte(p['nc']),
    page,
  };
}

/** Les paramètres de l'adresse, toujours dans le même ordre, sans les valeurs vides ; la période est toujours là. */
export function paramsDepuisRecherche(r: Recherche): Record<string, string> {
  const f = r.filtres;
  const valeurs: [string, string | null][] = [
    ['q', r.q],
    ['ville', f.ville === VILLE_PAR_DEFAUT ? null : f.ville],
    ['periode', f.periode],
    ['type', f.type],
    ['meuble', f.meuble === null ? null : f.meuble ? '1' : '0'],
    ['quartier', f.quartier.join(',')],
    ['min', f.min === null ? null : String(f.min)],
    ['max', f.max === null ? null : String(f.max)],
    ['equipements', f.equipements.join(',')],
    ['arrivee', f.arrivee],
    ['depart', f.depart],
    ['nc', r.nc],
    ['page', r.page > 1 ? String(r.page) : null],
  ];
  const params: Record<string, string> = {};
  for (const [cle, valeur] of valeurs) {
    if (valeur) {
      params[cle] = valeur;
    }
  }
  return params;
}

/**
 * La recherche qui suit « comprendre » : les filtres compris, la phrase en q, ce qui n'a pas été compris en nc, page 1.
 * Sans période dans la phrase, l'onglet « nuit » seulement s'il n'y a que des annonces à la nuit.
 * Tout repasse par les règles de l'adresse : la réponse ne peut pas y mettre ce qu'une adresse refuserait.
 */
export function rechercheDepuisComprehension(c: Comprehension, phrase: string): Recherche {
  const f = c.filters;
  const periode: Periode = f.periode ?? (c.tabs.mois === 0 && c.tabs.nuit > 0 ? 'nuit' : 'mois');
  return rechercheDepuisParams({
    q: phrase,
    ville: c.ville,
    periode,
    type: f.type ?? undefined,
    meuble: f.meuble === null ? undefined : f.meuble ? '1' : '0',
    quartier: f.quartier.map((q) => q.slug).join(','),
    min: f.min === null ? undefined : String(f.min),
    max: f.max === null ? undefined : String(f.max),
    equipements: f.equipements.join(','),
    // Des nuits sans dates (« pour 3 nuits ») ne donnent pas de séjour : seules les deux dates comptent.
    arrivee: f.arrivee ?? undefined,
    depart: f.depart ?? undefined,
    nc: f.non_compris,
  });
}

/**
 * Une autre ville : la même recherche (période, type, prix…), sans les quartiers de l'ancienne ville ni la phrase, qui
 * pouvait les nommer ; page 1.
 */
export function changerVille(r: Recherche, ville: string): Recherche {
  return { filtres: { ...r.filtres, ville, quartier: [] }, q: null, nc: null, page: 1 };
}

/** La ville dans un lien vers la recherche : rien pour Yaoundé, que l'adresse sous-entend. */
export function paramsVille(ville: string): Params {
  return ville === VILLE_PAR_DEFAUT ? {} : { ville };
}
