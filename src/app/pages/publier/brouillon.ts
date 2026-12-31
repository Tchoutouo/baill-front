import { inject, Injectable } from '@angular/core';
import { AlertePhoto, MotifAlerte, Photo, Publieur, SourceChamp, TypeLogement } from '../../api/modeles';
import { Stockage } from '../../api/stockage';
import { EtapePublier, ETAPES, Location, MODELE_VIDE, ModeleAnnonce, NOM_QUARTIER_MAX } from '../../regles/annonce-form';
import { CHAMPS_LISIBLES, Marques } from '../../regles/lecture';
import { FORME_SLUG, VILLE_PAR_DEFAUT } from '../../regles/villes';

const CLE = 'bn.brouillon';

/**
 * Une photo du brouillon, avec l'heure où le serveur l'a reçue, en millisecondes : le serveur l'efface 24 heures après
 * si aucune annonce ne l'a prise. Sans heure (brouillon plus ancien), celle du brouillon.
 */
export type PhotoGardee = Photo & { recue?: number };

/** Ce que l'aide à la publication a laissé : le message, les marques « À vérifier », les alertes des photos. */
export interface AideGardee {
  texte: string;
  marques: Marques;
  alertes: AlertePhoto[];
  /** Vrai si l'aide a rempli au moins un champ : l'annonce partira avec la source « assistant ». */
  utilisee: boolean;
  /** La personne a choisi la couverture elle-même (« Mettre en premier ») : l'aide ne la change plus. */
  couvertureChoisie: boolean;
  /** Les photos gardées malgré une alerte (« Garder ») : une nouvelle lecture ne les signale plus. */
  gardees: string[];
}

/**
 * L'annonce en cours, gardée sur le téléphone. `enregistre` : l'heure de l'écriture, en millisecondes. La version 2
 * (projet 2) ajoute l'étape d'aide (0) et `aide` ; une version 1 se relit avec `aide: null`. La version 3 ajoute au
 * modèle la ville et le quartier tapé ; une version 1 ou 2 s'ouvre à Yaoundé, quartier de la liste.
 */
export interface Brouillon {
  version: 3;
  enregistre: number;
  etape: EtapePublier;
  modele: ModeleAnnonce;
  photos: PhotoGardee[];
  aide: AideGardee | null;
}

type Brut = Record<string, unknown>;

const PUBLIEURS: readonly Publieur[] = ['proprietaire', 'agent'];
const LOCATIONS: readonly Location[] = ['mois', 'nuit', 'les_deux'];
const TYPES: readonly TypeLogement[] = ['chambre', 'studio', 'appartement', 'maison'];
const SOURCES: readonly SourceChamp[] = ['dit', 'vu', 'propose'];
const MOTIFS: readonly MotifAlerte[] = ['numero_maison', 'plaque', 'personne', 'document', 'floue', 'sombre'];
const TEXTE_MAX = 1000;

function estObjet(v: unknown): v is Brut {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parmi<T>(liste: readonly T[], v: unknown): T | null {
  return liste.includes(v as T) ? (v as T) : null;
}

const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const chaine = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Le modèle relu champ par champ : une valeur d'un autre type (brouillon ancien ou retouché) repart à vide. */
function modeleDepuis(v: Brut, avecVille: boolean): ModeleAnnonce {
  const ville = avecVille && typeof v['ville'] === 'string' && FORME_SLUG.test(v['ville']) ? v['ville'] : VILLE_PAR_DEFAUT;
  const tape = avecVille && typeof v['quartier_propose'] === 'string' ? v['quartier_propose'].slice(0, NOM_QUARTIER_MAX) : null;
  return {
    ...MODELE_VIDE,
    publisher: parmi(PUBLIEURS, v['publisher']),
    furnished: typeof v['furnished'] === 'boolean' ? v['furnished'] : null,
    location: parmi(LOCATIONS, v['location']),
    type: parmi(TYPES, v['type']),
    ville,
    quartier: tape === null && typeof v['quartier'] === 'string' && v['quartier'] !== '' ? v['quartier'] : null,
    quartier_propose: tape,
    landmark: chaine(v['landmark']),
    price_month: nombre(v['price_month']),
    advance_months: nombre(v['advance_months']),
    deposit_months: nombre(v['deposit_months']),
    agent_commission: nombre(v['agent_commission']),
    price_night: nombre(v['price_night']),
    price_week: nombre(v['price_week']),
    stay_deposit: nombre(v['stay_deposit']),
    equipments: Array.isArray(v['equipments']) ? v['equipments'].filter((e): e is string => typeof e === 'string') : [],
    title: chaine(v['title']),
    description: chaine(v['description']),
    whatsapp_phone: chaine(v['whatsapp_phone']),
    call_phone: chaine(v['call_phone']),
    consent: v['consent'] === true,
  };
}

/** Les entrées d'un objet dont la valeur est une source connue ; `cles` limite les clés gardées. */
function sources(v: unknown, cles?: readonly string[]): Record<string, SourceChamp> {
  if (!estObjet(v)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(v).filter(([cle, source]) => (cles === undefined || cles.includes(cle)) && parmi(SOURCES, source) !== null),
  ) as Record<string, SourceChamp>;
}

/** L'aide relue champ par champ : un brouillon retouché ne peut marquer ni un numéro ni le consentement. */
function aideDepuis(v: unknown): AideGardee | null {
  if (!estObjet(v)) {
    return null;
  }
  const marques = estObjet(v['marques']) ? v['marques'] : {};
  const champsSimples = CHAMPS_LISIBLES.filter((c) => c !== 'equipments');
  return {
    texte: chaine(v['texte']).slice(0, TEXTE_MAX),
    marques: {
      champs: sources(marques['champs'], champsSimples),
      equipements: sources(marques['equipements']),
      couverture: typeof marques['couverture'] === 'string' ? marques['couverture'] : null,
      retires: Array.isArray(marques['retires']) ? marques['retires'].filter((c): c is string => typeof c === 'string') : [],
    },
    alertes: Array.isArray(v['alertes'])
      ? v['alertes'].filter((a): a is AlertePhoto => estObjet(a) && typeof a['photo'] === 'string' && parmi(MOTIFS, a['motif']) !== null)
          .map((a) => ({ photo: a.photo, motif: a.motif }))
      : [],
    utilisee: v['utilisee'] === true,
    couvertureChoisie: v['couvertureChoisie'] === true,
    gardees: Array.isArray(v['gardees']) ? v['gardees'].filter((t): t is string => typeof t === 'string') : [],
  };
}

function estPhoto(v: unknown): v is PhotoGardee {
  return estObjet(v) && typeof v['token'] === 'string' && typeof v['status'] === 'string' && Array.isArray(v['sizes']);
}

/** Une heure de réception illisible est oubliée : la photo prend alors celle du brouillon. */
function heureLisible(p: PhotoGardee): PhotoGardee {
  if (p.recue === undefined || Number.isFinite(p.recue)) {
    return p;
  }
  const photo = { ...p };
  delete photo.recue;
  return photo;
}

/** Le brouillon de la page Publier, dans le stockage du navigateur ; un brouillon illisible est ignoré. */
@Injectable({ providedIn: 'root' })
export class BrouillonService {
  private readonly stockage = inject(Stockage);

  lire(): Brouillon | null {
    const b = this.stockage.lire<unknown>(CLE, null);
    const version = estObjet(b) ? b['version'] : null;
    if (!estObjet(b) || (version !== 1 && version !== 2 && version !== 3) || !estObjet(b['modele']) || !Array.isArray(b['photos'])) {
      return null;
    }
    const etape = parmi<EtapePublier>(version === 1 ? ETAPES : [0, ...ETAPES], b['etape']);
    const enregistre = nombre(b['enregistre']);
    if (etape === null || enregistre === null) {
      return null;
    }
    return {
      version: 3,
      enregistre,
      etape,
      modele: modeleDepuis(b['modele'], version === 3),
      photos: b['photos'].filter(estPhoto).map(heureLisible),
      aide: version === 1 ? null : aideDepuis(b['aide']),
    };
  }

  /** Faux si le téléphone n'a pas pu le garder (stockage plein ou refusé) : le formulaire continue sans brouillon. */
  ecrire(b: Brouillon): boolean {
    return this.stockage.ecrire(CLE, b);
  }

  effacer(): void {
    this.stockage.retirer(CLE);
  }
}
