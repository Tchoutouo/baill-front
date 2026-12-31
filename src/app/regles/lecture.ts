import { EquipementsLus, Lecture, SourceChamp } from '../api/modeles';
import { CHAMPS_ETAPES, Etape, ModeleAnnonce } from './annonce-form';

/** Les champs que la lecture des photos et du message peut remplir : jamais les numéros ni le consentement. */
export type ChampLisible =
  | 'publisher'
  | 'furnished'
  | 'location'
  | 'type'
  | 'ville'
  | 'quartier'
  | 'landmark'
  | 'price_month'
  | 'advance_months'
  | 'deposit_months'
  | 'agent_commission'
  | 'price_night'
  | 'price_week'
  | 'stay_deposit'
  | 'equipments'
  | 'title'
  | 'description';

export const CHAMPS_LISIBLES: readonly ChampLisible[] = [
  'publisher',
  'furnished',
  'location',
  'type',
  // Avant le quartier : une autre ville vide le quartier, que la même lecture peut alors remplir.
  'ville',
  'quartier',
  'landmark',
  'price_month',
  'advance_months',
  'deposit_months',
  'agent_commission',
  'price_night',
  'price_week',
  'stay_deposit',
  'equipments',
  'title',
  'description',
];

type ChampSimple = Exclude<ChampLisible, 'equipments'>;

/**
 * Les marques « À vérifier » : la source de chaque champ rempli par l'aide, tant que la personne ne l'a ni modifié
 * ni validé. Les équipements sont marqués un par un (code → source), la couverture par le jeton de sa photo.
 */
export interface Marques {
  champs: Partial<Record<ChampSimple, SourceChamp>>;
  equipements: Partial<Record<string, SourceChamp>>;
  couverture: string | null;
  /** Les équipements que l'aide avait cochés et que la personne a décochés : une nouvelle lecture ne les recoche pas. */
  retires: string[];
}

export const MARQUES_VIDES: Readonly<Marques> = Object.freeze({ champs: {}, equipements: {}, couverture: null, retires: [] });

const DU_MOIS: readonly ChampLisible[] = ['price_month', 'advance_months', 'deposit_months'];
const DE_LA_NUIT: readonly ChampLisible[] = ['price_night', 'price_week', 'stay_deposit'];

const vide = (v: unknown): boolean => v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** Un nom de quartier tapé, même incomplet, est le geste de la personne : un quartier lu ne le remplace pas. */
const quartierTape = (m: ModeleAnnonce): boolean => m.quartier_propose !== null && m.quartier_propose.trim() !== '';

const pasAuMois = (m: ModeleAnnonce): boolean => m.furnished === true && m.location === 'nuit';
const pasALaNuit = (m: ModeleAnnonce): boolean => m.furnished === false || (m.furnished === true && m.location === 'mois');

/**
 * Le modèle exclut-il ce champ ? Un champ exclu n'est ni rempli ni compté. Un champ que le formulaire ne montre pas
 * encore parce qu'une réponse manque (meublé ou non, qui publie) n'est pas exclu : il apparaîtra avec sa valeur au
 * choix de la personne, et l'envoi oublie de toute façon un champ caché (champsDepuisModele).
 */
function exclu(m: ModeleAnnonce, champ: ChampLisible): boolean {
  if (champ === 'location') {
    return m.furnished === false;
  }
  if (champ === 'agent_commission') {
    return m.publisher === 'proprietaire' || pasAuMois(m);
  }
  if (DU_MOIS.includes(champ)) {
    return pasAuMois(m);
  }
  return DE_LA_NUIT.includes(champ) && pasALaNuit(m);
}

/**
 * Pose une lecture dans le formulaire sans écraser ce que la personne a touché (conception 5.5, « Relancer l'aide ») :
 * seul un champ vide ou encore marqué reçoit la valeur lue, le titre aussi quand il vaut encore le titre proposé
 * automatiquement (`titreAuto`), et la liste des équipements seulement si chaque code coché est encore marqué.
 */
export function appliquerLecture(
  modele: ModeleAnnonce,
  lecture: Lecture,
  marques: Marques,
  titreAuto = '',
): { modele: ModeleAnnonce; marques: Marques; remplis: number } {
  const suivant: ModeleAnnonce = { ...modele, equipments: [...modele.equipments] };
  const champs = { ...marques.champs };
  let equipements = { ...marques.equipements };
  const remplis = new Set<ChampLisible>();

  for (const champ of CHAMPS_LISIBLES) {
    const lu = lecture.champs[champ];
    if (!lu) {
      continue;
    }
    if (champ === 'equipments') {
      const libre = modele.equipments.every((code) => marques.equipements[code] !== undefined);
      if (libre) {
        const liste = lu as EquipementsLus;
        const codes = liste.valeur.filter((code) => !marques.retires.includes(code));
        suivant.equipments = [...codes];
        equipements = Object.fromEntries(codes.map((code) => [code, liste.sources?.[code] ?? liste.source]));
        if (codes.length > 0) {
          remplis.add(champ);
        }
      }
      continue;
    }
    if (champ === 'ville') {
      // La ville du modèle n'est jamais vide (la ville retenue) : celle que le message nomme la remplace.
      if (lu.valeur !== suivant.ville) {
        suivant.ville = lu.valeur as string;
        suivant.quartier = null;
        suivant.quartier_propose = null;
        delete champs.quartier;
        champs.ville = lu.source;
        remplis.add(champ);
      }
      continue;
    }
    const actuelle = suivant[champ];
    const libre =
      (champ !== 'quartier' || !quartierTape(suivant)) &&
      (vide(actuelle) || champs[champ] !== undefined || (champ === 'title' && titreAuto !== '' && actuelle === titreAuto));
    if (libre) {
      (suivant as unknown as Record<string, unknown>)[champ] = lu.valeur;
      champs[champ] = lu.source;
      remplis.add(champ);
      if (champ === 'quartier') {
        suivant.quartier_propose = null;
      }
    }
  }

  // Avec le modèle obtenu, un champ exclu retrouve sa valeur et sa marque d'avant.
  for (const champ of [...remplis]) {
    if (champ !== 'equipments' && exclu(suivant, champ)) {
      (suivant as unknown as Record<string, unknown>)[champ] = modele[champ];
      if (marques.champs[champ] === undefined) {
        delete champs[champ];
      } else {
        champs[champ] = marques.champs[champ];
      }
      remplis.delete(champ);
    }
  }

  return { modele: suivant, marques: { champs, equipements, couverture: marques.couverture, retires: [...marques.retires] }, remplis: remplis.size };
}

export function sansMarque(m: Marques, champ: ChampLisible): Marques {
  if (champ === 'equipments') {
    return { ...m, equipements: {} };
  }
  const champs = { ...m.champs };
  delete champs[champ];
  return { ...m, champs };
}

export function sansMarqueEquipement(m: Marques, code: string): Marques {
  const equipements = { ...m.equipements };
  delete equipements[code];
  return { ...m, equipements };
}

/** La personne décoche un équipement : sa marque tombe, et s'il venait de l'aide, une nouvelle lecture ne le recoche pas. */
export function equipementRetire(m: Marques, code: string): Marques {
  const retire = m.equipements[code] !== undefined && !m.retires.includes(code);
  return { ...sansMarqueEquipement(m, code), retires: retire ? [...m.retires, code] : [...m.retires] };
}

/** La personne coche un équipement : c'est son choix, ni marque ni refus. */
export function equipementRemis(m: Marques, code: string): Marques {
  return { ...sansMarqueEquipement(m, code), retires: m.retires.filter((c) => c !== code) };
}

/** « Continuer » sur une étape valide : la personne a vérifié ses champs, leurs marques tombent. */
export function sansMarquesEtape(m: Marques, etape: Etape): Marques {
  const champs = { ...m.champs };
  for (const nom of CHAMPS_ETAPES[etape]) {
    delete champs[nom as ChampSimple];
  }
  return {
    champs,
    equipements: etape === 4 ? {} : { ...m.equipements },
    couverture: etape === 2 ? null : m.couverture,
    retires: [...m.retires],
  };
}

export function marquesVides(m: Marques): boolean {
  return Object.keys(m.champs).length === 0 && Object.keys(m.equipements).length === 0 && m.couverture === null && m.retires.length === 0;
}
