import { FiltreRetirable, TypeLogement } from '../api/modeles';
import { plageDates } from './dates';
import { Recherche } from './filtres-url';
import { prix } from './prix';

export type CleEtiquette = 'type' | 'meuble' | 'quartier' | 'min' | 'max' | 'dates' | 'equipement' | 'nc';

/** Un filtre de la recherche, tel que la page le montre : « Chambre », « Melen », « 40 000 FCFA max »… */
export interface Etiquette {
  cle: CleEtiquette;
  /** Le slug du quartier, le code de l'équipement, la valeur du filtre ; null pour les dates et la partie non comprise. */
  valeur: string | null;
  texte: string;
}

/** Les noms que seul le référentiel connaît. */
export interface NomsReferentiel {
  nomQuartier(slug: string): string | null;
  libelleEquipement(code: string): string | null;
}

/** Le nom d'un type de logement, partagé avec le panneau des filtres. */
export function nomType(type: TypeLogement): string {
  switch (type) {
    case 'chambre':
      return $localize`:@@type.chambre:Chambre`;
    case 'studio':
      return $localize`:@@type.studio:Studio`;
    case 'appartement':
      return $localize`:@@type.appartement:Appartement`;
    case 'maison':
      return $localize`:@@type.maison:Maison`;
  }
}

/** « Studio meublé », « Chambre meublée »… ; sans meublé, le type seul. */
export function nomTypeMeuble(type: TypeLogement, meuble: boolean): string {
  if (!meuble) {
    return nomType(type);
  }
  switch (type) {
    case 'chambre':
      return $localize`:@@fiche.chambreMeublee:Chambre meublée`;
    case 'studio':
      return $localize`:@@fiche.studioMeuble:Studio meublé`;
    case 'appartement':
      return $localize`:@@fiche.appartementMeuble:Appartement meublé`;
    case 'maison':
      return $localize`:@@fiche.maisonMeublee:Maison meublée`;
  }
}

/** « Meublé » ou « Non meublé », partagé avec le panneau des filtres. */
export function nomMeuble(meuble: boolean): string {
  return meuble ? $localize`:@@etiquette.meuble:Meublé` : $localize`:@@etiquette.nonMeuble:Non meublé`;
}

/**
 * Les étiquettes d'une recherche, dans cet ordre : type, meublé, quartiers, prix minimum et maximum, dates, équipements,
 * partie non comprise. Un quartier ou un équipement que le référentiel ne connaît pas n'en donne pas (l'API l'ignore aussi).
 * Les dates ne comptent qu'à la nuit : au mois, elles ne changent rien aux annonces.
 */
export function etiquettes(r: Recherche, noms: NomsReferentiel, locale: string): Etiquette[] {
  const f = r.filtres;
  const liste: Etiquette[] = [];
  if (f.type !== null) {
    liste.push({ cle: 'type', valeur: f.type, texte: nomType(f.type) });
  }
  if (f.meuble !== null) {
    liste.push({
      cle: 'meuble',
      valeur: f.meuble ? '1' : '0',
      texte: nomMeuble(f.meuble),
    });
  }
  for (const slug of f.quartier) {
    const nom = noms.nomQuartier(slug);
    if (nom !== null) {
      liste.push({ cle: 'quartier', valeur: slug, texte: nom });
    }
  }
  if (f.min !== null) {
    liste.push({ cle: 'min', valeur: String(f.min), texte: $localize`:@@etiquette.min:${prix(f.min, locale)}:montant: min` });
  }
  if (f.max !== null) {
    liste.push({ cle: 'max', valeur: String(f.max), texte: $localize`:@@etiquette.max:${prix(f.max, locale)}:montant: max` });
  }
  if (f.periode === 'nuit' && f.arrivee !== null && f.depart !== null) {
    liste.push({ cle: 'dates', valeur: null, texte: plageDates(f.arrivee, f.depart, locale) });
  }
  for (const code of f.equipements) {
    const libelle = noms.libelleEquipement(code);
    if (libelle !== null) {
      liste.push({ cle: 'equipement', valeur: code, texte: libelle });
    }
  }
  if (r.nc !== null) {
    liste.push({ cle: 'nc', valeur: null, texte: $localize`:@@etiquette.nc:Pas compris\u00a0: «\u00a0${r.nc}:texte:\u00a0»` });
  }
  return liste;
}

/** La recherche sans ce seul filtre (pour un quartier ou un équipement, sans cette seule valeur ; pour les dates, sans les deux), en page 1. */
export function sansEtiquette(r: Recherche, e: Etiquette): Recherche {
  const f = { ...r.filtres };
  switch (e.cle) {
    case 'type':
      f.type = null;
      break;
    case 'meuble':
      f.meuble = null;
      break;
    case 'quartier':
      f.quartier = f.quartier.filter((slug) => slug !== e.valeur);
      break;
    case 'min':
      f.min = null;
      break;
    case 'max':
      f.max = null;
      break;
    case 'dates':
      f.arrivee = null;
      f.depart = null;
      break;
    case 'equipement':
      f.equipements = f.equipements.filter((code) => code !== e.valeur);
      break;
    case 'nc':
      return { ...r, nc: null, page: 1 };
  }
  return { ...r, filtres: f, page: 1 };
}

/** La recherche sans tout un filtre (tous ses quartiers, tous ses équipements) : les boutons « Sans… » de la recherche vide. */
export function sansFiltre(r: Recherche, cle: FiltreRetirable): Recherche {
  const f = { ...r.filtres };
  switch (cle) {
    case 'type':
      f.type = null;
      break;
    case 'meuble':
      f.meuble = null;
      break;
    case 'quartier':
      f.quartier = [];
      break;
    case 'min':
      f.min = null;
      break;
    case 'max':
      f.max = null;
      break;
    case 'equipements':
      f.equipements = [];
      break;
  }
  return { ...r, filtres: f, page: 1 };
}

/** L'étiquette qui montre chaque filtre retirable. */
export function cleEtiquette(cle: FiltreRetirable): CleEtiquette {
  return cle === 'equipements' ? 'equipement' : cle;
}

/** « Logements au mois à Melen », « Meublés à la nuit à Douala » : le quartier seulement s'il y en a un seul de connu, sinon la ville. */
export function titreRecherche(r: Recherche, nomQuartier: (slug: string) => string | null, nomVille: string): string {
  const noms = r.filtres.quartier.map(nomQuartier).filter((nom): nom is string => nom !== null);
  const lieu = noms.length === 1 ? noms[0] : nomVille;
  return r.filtres.periode === 'nuit'
    ? $localize`:@@recherche.titreNuit:Meublés à la nuit à ${lieu}:lieu:`
    : $localize`:@@recherche.titreMois:Logements au mois à ${lieu}:lieu:`;
}

/** Ce qu'il faut pour nommer le lieu d'une annonce : le référentiel, ou son double dans un test. */
export interface NomsDeLieux {
  nomQuartier(ville: string, slug: string): string | null;
  nomVille(slug: string): string;
}

/** « Akwa, Douala » : le quartier tapé par le bailleur s'il y en a un, sinon celui de la liste (son slug tant qu'elle n'est pas venue). */
export function lieuAnnonce(a: { ville: string; quartier: string | null; quartier_propose: string | null }, noms: NomsDeLieux): string {
  const quartier = a.quartier_propose ?? (a.quartier === null ? null : (noms.nomQuartier(a.ville, a.quartier) ?? a.quartier));
  const ville = noms.nomVille(a.ville);
  return quartier ? `${quartier}, ${ville}` : ville;
}
