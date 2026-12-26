import { inject, Injectable } from '@angular/core';
import { Photo, Publieur, TypeLogement } from '../../api/modeles';
import { Stockage } from '../../api/stockage';
import { Etape, ETAPES, Location, MODELE_VIDE, ModeleAnnonce } from '../../regles/annonce-form';

const CLE = 'bn.brouillon';

/**
 * Une photo du brouillon, avec l'heure où le serveur l'a reçue, en millisecondes : le serveur l'efface 24 heures après
 * si aucune annonce ne l'a prise. Sans heure (brouillon plus ancien), celle du brouillon.
 */
export type PhotoGardee = Photo & { recue?: number };

/** L'annonce en cours, gardée sur le téléphone. `enregistre` : l'heure de l'écriture, en millisecondes. */
export interface Brouillon {
  version: 1;
  enregistre: number;
  etape: Etape;
  modele: ModeleAnnonce;
  photos: PhotoGardee[];
}

type Brut = Record<string, unknown>;

const PUBLIEURS: readonly Publieur[] = ['proprietaire', 'agent'];
const LOCATIONS: readonly Location[] = ['mois', 'nuit', 'les_deux'];
const TYPES: readonly TypeLogement[] = ['chambre', 'studio', 'appartement', 'maison'];

function estObjet(v: unknown): v is Brut {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parmi<T>(liste: readonly T[], v: unknown): T | null {
  return liste.includes(v as T) ? (v as T) : null;
}

const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const chaine = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Le modèle relu champ par champ : une valeur d'un autre type (brouillon ancien ou retouché) repart à vide. */
function modeleDepuis(v: Brut): ModeleAnnonce {
  return {
    ...MODELE_VIDE,
    publisher: parmi(PUBLIEURS, v['publisher']),
    furnished: typeof v['furnished'] === 'boolean' ? v['furnished'] : null,
    location: parmi(LOCATIONS, v['location']),
    type: parmi(TYPES, v['type']),
    quartier: typeof v['quartier'] === 'string' && v['quartier'] !== '' ? v['quartier'] : null,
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
    if (!estObjet(b) || b['version'] !== 1 || !estObjet(b['modele']) || !Array.isArray(b['photos'])) {
      return null;
    }
    const etape = parmi(ETAPES, b['etape']);
    const enregistre = nombre(b['enregistre']);
    if (etape === null || enregistre === null) {
      return null;
    }
    return { version: 1, enregistre, etape, modele: modeleDepuis(b['modele']), photos: b['photos'].filter(estPhoto).map(heureLisible) };
  }

  /** Faux si le téléphone n'a pas pu le garder (stockage plein ou refusé) : le formulaire continue sans brouillon. */
  ecrire(b: Brouillon): boolean {
    return this.stockage.ecrire(CLE, b);
  }

  effacer(): void {
    this.stockage.retirer(CLE);
  }
}
