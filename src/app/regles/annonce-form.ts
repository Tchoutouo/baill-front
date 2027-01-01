import { FieldContext, FieldTree, hidden, max, maxLength, min, required, schema, validate } from '@angular/forms/signals';
import { AnnonceBailleur, AnnonceEquipe, Carte, ChampsAnnonce, Equipement, Fiche, PhotoCarte, Publieur, Quartier, TypeLogement, Ville } from '../api/modeles';
import { calculerEntree } from './calcul';
import { nomTypeMeuble } from './etiquettes';
import { normaliserTelephone, pourSaisie, validerTelephone } from './telephone';
import { NOM_VILLE_PAR_DEFAUT, VILLE_PAR_DEFAUT } from './villes';

/** Comment se loue un meublé ; un logement non meublé se loue au mois. Ce choix n'existe que dans le front. */
export type Location = 'mois' | 'nuit' | 'les_deux';
export type Etape = 1 | 2 | 3 | 4 | 5;
export const ETAPES: readonly Etape[] = [1, 2, 3, 4, 5];
/** Les étapes de la page Publier : l'écran d'aide (0, projet 2), puis les cinq du formulaire. */
export type EtapePublier = 0 | Etape;

/** Le formulaire de publication, tel qu'on le remplit (et tel que le brouillon le garde). */
export interface ModeleAnnonce {
  publisher: Publieur | null;
  furnished: boolean | null;
  location: Location | null;
  type: TypeLogement | null;
  /** Le slug de la ville de l'annonce ; elle ne change plus une fois l'annonce créée. */
  ville: string;
  /** Slug d'un quartier de la liste ; null quand le quartier est tapé. */
  quartier: string | null;
  /** null : le quartier est choisi dans la liste. Une chaîne, même vide : il est tapé (« Mon quartier n'est pas dans la liste »). */
  quartier_propose: string | null;
  landmark: string;
  price_month: number | null;
  advance_months: number | null;
  deposit_months: number | null;
  agent_commission: number | null;
  price_night: number | null;
  price_week: number | null;
  stay_deposit: number | null;
  equipments: string[];
  title: string;
  description: string;
  whatsapp_phone: string;
  call_phone: string;
  consent: boolean;
}

export const MODELE_VIDE: Readonly<ModeleAnnonce> = Object.freeze({
  publisher: null,
  furnished: null,
  location: null,
  type: null,
  ville: VILLE_PAR_DEFAUT,
  quartier: null,
  quartier_propose: null,
  landmark: '',
  price_month: null,
  advance_months: null,
  deposit_months: null,
  agent_commission: null,
  price_night: null,
  price_week: null,
  stay_deposit: null,
  equipments: [],
  title: '',
  description: '',
  whatsapp_phone: '',
  call_phone: '',
  consent: false,
});

// Les bornes d'AnnonceRequest dans le back.
export const REPERE_MAX = 120;
/** Le nom d'un quartier tapé : de 2 à 60 caractères, comme au back. */
export const NOM_QUARTIER_MIN = 2;
export const NOM_QUARTIER_MAX = 60;
/** Le motif du back (QuartiersProposes) : une lettre ou un chiffre d'abord, puis lettres, chiffres, espaces, tirets, apostrophes, points. */
const FORME_NOM_QUARTIER = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’.\-]*$/u;

/**
 * Ce qui ne va pas dans un nom de quartier (déjà passé par nomDeQuartier, non vide), selon les règles du back, ou null.
 * Sert au nom tapé d'une annonce et au nom que l'équipe valide.
 */
export function erreurNomQuartier(nom: string): { kind: 'longueur' | 'forme'; message: string } | null {
  const n = [...nom].length;
  if (n < NOM_QUARTIER_MIN || n > NOM_QUARTIER_MAX) {
    return { kind: 'longueur', message: $localize`:@@annonce.quartierLongueur:Le nom du quartier doit faire de 2 à 60 caractères.` };
  }
  return FORME_NOM_QUARTIER.test(nom)
    ? null
    : {
        kind: 'forme',
        message: $localize`:@@annonce.quartierForme:Le nom du quartier ne prend que des lettres, des chiffres, des espaces, des tirets, des apostrophes et des points.`,
      };
}

/** Le nom tapé tel qu'il part : sans espaces au bord, sans espaces en double. */
export function nomDeQuartier(s: string): string {
  return s.replace(/\s+/gu, ' ').trim();
}

/** Le nom du quartier du modèle : le nom tapé, sinon celui de la liste de sa ville ; null s'il manque. */
export function nomQuartierDuModele(
  m: Pick<ModeleAnnonce, 'ville' | 'quartier' | 'quartier_propose'>,
  nomQuartier: (ville: string, slug: string) => string | null,
): string | null {
  if (m.quartier_propose !== null) {
    return nomDeQuartier(m.quartier_propose) || null;
  }
  return m.quartier === null ? null : nomQuartier(m.ville, m.quartier);
}
export const TITRE_MAX = 90;
export const DESCRIPTION_MAX = 3000;
const TITRE_MIN = 5;
const DESCRIPTION_MIN = 20;
const LOYER = [5000, 5_000_000] as const;
const NUIT = [2000, 500_000] as const;
export const AVANCE_MAX = 24;
export const CAUTION_MAX = 12;
const COMMISSION_MAX = 5_000_000;
const CAUTION_SEJOUR_MAX = 1_000_000;

type FaconDeLouer = Pick<ModeleAnnonce, 'furnished' | 'location'>;

/** Un prix au mois : tout logement non meublé, et un meublé loué au mois ou des deux façons. */
export function auMois(m: FaconDeLouer): boolean {
  return m.furnished === false || (m.furnished === true && (m.location === 'mois' || m.location === 'les_deux'));
}

/** Un prix à la nuit : un meublé loué à la nuit ou des deux façons. */
export function aLaNuit(m: FaconDeLouer): boolean {
  return m.furnished === true && (m.location === 'nuit' || m.location === 'les_deux');
}

/** La commission ne s'affiche qu'au mois, et seulement pour un agent. */
export function avecCommission(m: FaconDeLouer & Pick<ModeleAnnonce, 'publisher'>): boolean {
  return auMois(m) && m.publisher === 'agent';
}

const entier = (message: string) => (ctx: FieldContext<number | null>) => {
  const v = ctx.value();
  return v !== null && Number.isFinite(v) && !Number.isInteger(v) ? { kind: 'entier', message } : null;
};

/** Les règles du back, avec les messages de la page. Un champ masqué (sans objet pour ce logement) ne compte pas. */
export const schemaAnnonce = schema<ModeleAnnonce>((p) => {
  const location = (ctx: FieldContext<unknown>): FaconDeLouer => ({ furnished: ctx.valueOf(p.furnished), location: ctx.valueOf(p.location) });
  const mois = (ctx: FieldContext<unknown>) => auMois(location(ctx));
  const nuit = (ctx: FieldContext<unknown>) => aLaNuit(location(ctx));
  const commission = (ctx: FieldContext<unknown>) => mois(ctx) && ctx.valueOf(p.publisher) === 'agent';
  const nombreEntier = $localize`:@@annonce.entier:Indiquez un nombre entier.`;
  const negatif = $localize`:@@annonce.negatif:Le montant ne peut pas être négatif.`;

  // 1. Le logement.
  required(p.publisher, { message: $localize`:@@annonce.publieurRequis:Dites si vous êtes le propriétaire ou un agent.` });
  // « Non » (false) est une réponse : required() la prendrait pour un champ vide.
  validate(p.furnished, ({ value }) =>
    value() === null ? { kind: 'required', message: $localize`:@@annonce.meubleRequis:Dites si le logement est meublé.` } : null,
  );
  hidden(p.location, { when: (ctx) => ctx.valueOf(p.furnished) !== true });
  required(p.location, {
    message: $localize`:@@annonce.locationRequise:Choisissez comment vous le louez.`,
    when: (ctx) => ctx.valueOf(p.furnished) === true,
  });
  required(p.type, { message: $localize`:@@annonce.typeRequis:Choisissez le type de logement.` });
  // Le quartier vient de la liste, ou il est tapé : l'un ou l'autre est requis, avec le même message.
  const quartierRequis = $localize`:@@annonce.quartierRequis:Choisissez le quartier dans la liste, ou tapez son nom.`;
  const quartierTape = (ctx: FieldContext<unknown>) => ctx.valueOf(p.quartier_propose) !== null;
  required(p.quartier, { message: quartierRequis, when: (ctx) => !quartierTape(ctx) });
  hidden(p.quartier_propose, { when: (ctx) => !quartierTape(ctx) });
  validate(p.quartier_propose, ({ value }) => {
    const brut = value();
    if (brut === null) {
      return null;
    }
    const nom = nomDeQuartier(brut);
    return nom === '' ? { kind: 'required', message: quartierRequis } : erreurNomQuartier(nom);
  });
  maxLength(p.landmark, REPERE_MAX, { message: $localize`:@@annonce.repereMax:120 caractères au plus.` });

  // 3. Le prix, au mois.
  for (const champ of [p.price_month, p.advance_months, p.deposit_months]) {
    hidden(champ, { when: (ctx) => !mois(ctx) });
    validate(champ, entier(nombreEntier));
  }
  const loyerPlage = $localize`:@@annonce.loyerPlage:Le loyer doit être entre 5\u00a0000 et 5\u00a0000\u00a0000\u00a0FCFA.`;
  required(p.price_month, { message: $localize`:@@annonce.loyerRequis:Indiquez le loyer par mois.`, when: mois });
  min(p.price_month, LOYER[0], { message: loyerPlage });
  max(p.price_month, LOYER[1], { message: loyerPlage });
  const avancePlage = $localize`:@@annonce.avancePlage:L'avance doit être entre 0 et 24 mois.`;
  required(p.advance_months, { message: $localize`:@@annonce.avanceRequise:Indiquez l'avance en mois (0 s'il n'y en a pas).`, when: mois });
  min(p.advance_months, 0, { message: avancePlage });
  max(p.advance_months, AVANCE_MAX, { message: avancePlage });
  const cautionPlage = $localize`:@@annonce.cautionPlage:La caution doit être entre 0 et 12 mois.`;
  required(p.deposit_months, { message: $localize`:@@annonce.cautionRequise:Indiquez la caution en mois (0 s'il n'y en a pas).`, when: mois });
  min(p.deposit_months, 0, { message: cautionPlage });
  max(p.deposit_months, CAUTION_MAX, { message: cautionPlage });
  hidden(p.agent_commission, { when: (ctx) => !commission(ctx) });
  validate(p.agent_commission, entier(nombreEntier));
  required(p.agent_commission, {
    message: $localize`:@@annonce.commissionRequise:Indiquez votre commission (0 s'il n'y en a pas).`,
    when: commission,
  });
  min(p.agent_commission, 0, { message: negatif });
  max(p.agent_commission, COMMISSION_MAX, { message: $localize`:@@annonce.commissionMax:5\u00a0000\u00a0000\u00a0FCFA au plus.` });

  // 3. Le prix, à la nuit.
  for (const champ of [p.price_night, p.price_week, p.stay_deposit]) {
    hidden(champ, { when: (ctx) => !nuit(ctx) });
    validate(champ, entier(nombreEntier));
  }
  const nuitPlage = $localize`:@@annonce.nuitPlage:Le prix par nuit doit être entre 2\u00a0000 et 500\u00a0000\u00a0FCFA.`;
  required(p.price_night, { message: $localize`:@@annonce.nuitRequise:Indiquez le prix par nuit.`, when: nuit });
  min(p.price_night, NUIT[0], { message: nuitPlage });
  max(p.price_night, NUIT[1], { message: nuitPlage });
  validate(p.price_week, ({ value, valueOf }) => {
    const semaine = value();
    const prixNuit = valueOf(p.price_night);
    return semaine !== null && prixNuit !== null && (semaine < prixNuit || semaine > 7 * prixNuit)
      ? {
          kind: 'semaine',
          message: $localize`:@@annonce.semaine:Le prix à la semaine doit être entre le prix d'une nuit et celui de 7 nuits.`,
        }
      : null;
  });
  min(p.stay_deposit, 0, { message: negatif });
  max(p.stay_deposit, CAUTION_SEJOUR_MAX, { message: $localize`:@@annonce.cautionSejourMax:1\u00a0000\u00a0000\u00a0FCFA au plus.` });

  // 4. Les détails : les longueurs du back, espaces du bord retirées comme il le fait.
  const titre = $localize`:@@annonce.titreLongueur:Le titre doit faire entre 5 et 90 caractères.`;
  required(p.title, { message: titre });
  maxLength(p.title, TITRE_MAX, { message: titre });
  validate(p.title, ({ value }) => (value() !== '' && value().trim().length < TITRE_MIN ? { kind: 'longueur', message: titre } : null));
  const description = $localize`:@@annonce.descriptionLongueur:La description doit faire entre 20 et 3\u00a0000 caractères.`;
  required(p.description, { message: description });
  maxLength(p.description, DESCRIPTION_MAX, { message: description });
  validate(p.description, ({ value }) =>
    value() !== '' && value().trim().length < DESCRIPTION_MIN ? { kind: 'longueur', message: description } : null,
  );

  // 5. Contact et envoi.
  const whatsapp = $localize`:@@annonce.whatsappRequis:Indiquez votre numéro WhatsApp.`;
  required(p.whatsapp_phone, { message: whatsapp });
  validate(p.whatsapp_phone, ({ value }) => {
    if (value() !== '' && value().trim() === '') {
      return { kind: 'required', message: whatsapp };
    }
    const m = validerTelephone(value(), true);
    return m ? { kind: 'telephone', message: m } : null;
  });
  validate(p.call_phone, ({ value }) => {
    const m = validerTelephone(value(), false);
    return m ? { kind: 'telephone', message: m } : null;
  });
  required(p.consent, { message: $localize`:@@annonce.accord:Vous devez accepter que vos numéros soient donnés.` });
});

/** Les champs de chaque étape, dans l'ordre de la page ; « photos » n'est pas dans le modèle (la file des photos). */
export const CHAMPS_ETAPES: Readonly<Record<Etape, readonly string[]>> = {
  1: ['publisher', 'furnished', 'location', 'type', 'ville', 'quartier', 'quartier_propose', 'landmark'],
  2: ['photos'],
  3: ['price_month', 'advance_months', 'deposit_months', 'agent_commission', 'price_night', 'price_week', 'stay_deposit'],
  4: ['equipments', 'title', 'description'],
  5: ['whatsapp_phone', 'call_phone', 'consent'],
};

/** L'étape d'un champ du back (« photos.0 » est celle des photos) ; un champ inconnu reste sur la dernière. */
export function etapeDe(champ: string): Etape {
  const nom = champ.split('.')[0];
  return ETAPES.find((e) => CHAMPS_ETAPES[e].includes(nom)) ?? 5;
}

function nombre(v: number | null): number | null {
  return v !== null && Number.isFinite(v) ? v : null;
}

function texte(v: string): string | null {
  const t = v.trim();
  return t === '' ? null : t;
}

function telephone(v: string): string | null {
  const t = texte(v);
  return t === null ? null : (normaliserTelephone(t) ?? t);
}

/** Le champ du formulaire pour un nom du back (« photos.0 » → null : les photos ne sont pas dans le modèle). */
export function champDuModele(f: FieldTree<ModeleAnnonce>, nom: string): FieldTree<unknown> | null {
  const cle = nom.split('.')[0];
  return Object.hasOwn(MODELE_VIDE, cle) ? (f as unknown as Record<string, FieldTree<unknown>>)[cle] : null;
}

/** Les champs affichés d'une étape, dans l'ordre : ceux qui ne s'appliquent pas sont cachés. */
export function champsVisibles(f: FieldTree<ModeleAnnonce>, etape: Etape): FieldTree<unknown>[] {
  return CHAMPS_ETAPES[etape].flatMap((nom) => {
    const c = champDuModele(f, nom);
    return c && !c().hidden() ? [c] : [];
  });
}

/**
 * Ce qui part à l'API. Les champs sans objet pour ce logement (les prix de l'autre façon de louer, la commission d'un
 * propriétaire) et les facultatifs vides valent null : le back les traite comme absents.
 */
export function champsDepuisModele(m: ModeleAnnonce, tokens: string[]): ChampsAnnonce & { consent: true } {
  const mois = auMois(m);
  const nuit = aLaNuit(m);
  return {
    publisher: m.publisher as Publieur,
    furnished: m.furnished as boolean,
    type: m.type as TypeLogement,
    ville: m.ville,
    // L'un ou l'autre, jamais les deux : le back refuse un quartier de la liste avec un nom tapé.
    quartier: m.quartier_propose === null ? m.quartier : null,
    quartier_propose: m.quartier_propose === null ? null : nomDeQuartier(m.quartier_propose),
    landmark: texte(m.landmark),
    photos: [...tokens],
    price_month: mois ? nombre(m.price_month) : null,
    advance_months: mois ? nombre(m.advance_months) : null,
    deposit_months: mois ? nombre(m.deposit_months) : null,
    agent_commission: avecCommission(m) ? nombre(m.agent_commission) : null,
    price_night: nuit ? nombre(m.price_night) : null,
    price_week: nuit ? nombre(m.price_week) : null,
    stay_deposit: nuit ? nombre(m.stay_deposit) : null,
    equipments: [...m.equipments],
    title: m.title.trim(),
    description: m.description.trim(),
    whatsapp_phone: telephone(m.whatsapp_phone),
    call_phone: telephone(m.call_phone),
    consent: true,
  };
}

/**
 * Le formulaire rempli avec une annonce existante (sa version proposée). La façon de louer d'un meublé se déduit de
 * ses prix ; les numéros s'écrivent comme dans le champ ; l'accord a été donné à la création.
 */
export function modeleDepuisAnnonce(a: AnnonceBailleur): ModeleAnnonce {
  let location: Location | null = null;
  if (a.furnished) {
    location = a.price_night === null ? 'mois' : a.price_month === null ? 'nuit' : 'les_deux';
  }
  return {
    publisher: a.publisher,
    furnished: a.furnished,
    location,
    type: a.type,
    ville: a.ville,
    quartier: a.quartier,
    quartier_propose: a.quartier_propose,
    landmark: a.landmark ?? '',
    price_month: a.price_month,
    advance_months: a.advance_months,
    deposit_months: a.deposit_months,
    agent_commission: a.agent_commission,
    price_night: a.price_night,
    price_week: a.price_week,
    stay_deposit: a.stay_deposit,
    equipments: [...a.equipments],
    title: a.title,
    description: a.description,
    whatsapp_phone: pourSaisie(a.whatsapp_phone),
    call_phone: pourSaisie(a.call_phone),
    consent: true,
  };
}

function memeValeur(cle: string, x: unknown, y: unknown): boolean {
  if (Array.isArray(x) && Array.isArray(y)) {
    // L'ordre des photos compte (la première est la couverture) ; celui des équipements, non.
    const [p, q] = cle === 'equipments' ? [[...x].sort(), [...y].sort()] : [x, y];
    return p.length === q.length && p.every((v, i) => v === q[i]);
  }
  return x === y;
}

/**
 * Ce qui part à l'API pour une modification : seulement les champs qui changent, comparés tels que le back les
 * recevrait (espaces du bord retirés, numéros normalisés). Les champs devenus sans objet passent à null, comme à la
 * création : un meublé qui ne se loue plus à la nuit envoie price_night, price_week et stay_deposit à null.
 */
export function champsModifies(avant: ModeleAnnonce, apres: ModeleAnnonce, tokensAvant: string[], tokensApres: string[]): Partial<ChampsAnnonce> {
  const { consent: _a, ...ancien } = champsDepuisModele(avant, tokensAvant);
  const { consent: _b, ...nouveau } = champsDepuisModele(apres, tokensApres);
  const modifies: Partial<Record<keyof ChampsAnnonce, unknown>> = {};
  for (const cle of Object.keys(nouveau) as (keyof ChampsAnnonce)[]) {
    if (!memeValeur(cle, ancien[cle], nouveau[cle])) {
      modifies[cle] = nouveau[cle];
    }
  }
  return modifies as Partial<ChampsAnnonce>;
}

/** « Studio meublé à Bastos », « Chambre à Melen » ; vide tant que le type ou le quartier manque. */
export function titrePropose(type: TypeLogement | null, meuble: boolean | null, nomQuartier: string | null): string {
  if (type === null || !nomQuartier) {
    return '';
  }
  const nom = nomTypeMeuble(type, meuble === true);
  return $localize`:@@annonce.titrePropose:${nom}:type: à ${nomQuartier}:quartier:`;
}

/**
 * La fiche telle que les visiteurs la verront une fois l'annonce acceptée : la version proposée, avec toutes ses photos
 * (la première en couverture), et son bailleur comme « qui publie », formé comme le fait l'API (prénom, initiale du nom,
 * date d'inscription). `quartier` porte la position à montrer ; inconnu, on garde son slug, sans carte.
 */
export function ficheApercu(a: AnnonceEquipe, quartier: Quartier | undefined, equipements: Equipement[], ville: Ville | undefined): Fiche {
  const nom = (a.owner.last_name ?? '').trim();
  return {
    reference: a.reference,
    slug: a.slug,
    title: a.title,
    type: a.type,
    furnished: a.furnished,
    publisher: a.publisher,
    ville: { slug: a.ville, name: ville?.name ?? (a.ville === VILLE_PAR_DEFAUT ? NOM_VILLE_PAR_DEFAUT : a.ville) },
    quartier: {
      slug: quartier?.slug ?? a.quartier ?? '',
      name: quartier?.name ?? a.quartier_propose ?? a.quartier ?? '',
      status: a.quartier_status,
      map: quartier?.map ?? null,
    },
    photo: a.photos[0] ?? null,
    price_month: a.price_month,
    entry_total: a.entry?.total ?? null,
    commission: a.entry?.commission ?? null,
    price_night: a.price_night,
    price_week: a.price_week,
    published_at: a.published_at,
    confirmed_at: a.confirmed_at,
    freshness_at: a.confirmed_at ?? a.published_at,
    description: a.description,
    landmark: a.landmark,
    photos: a.photos,
    // Dans l'ordre du référentiel, comme sur la fiche publique.
    equipments: equipements.filter((e) => a.equipments.includes(e.code)),
    entry: a.entry
      ? {
          advance_months: a.advance_months ?? 0,
          advance: a.entry.advance,
          deposit_months: a.deposit_months ?? 0,
          deposit: a.entry.deposit,
          commission: a.entry.commission,
          total: a.entry.total,
        }
      : null,
    stay_deposit: a.stay_deposit,
    stay: null,
    publisher_info: {
      kind: a.publisher,
      first_name: a.owner.first_name,
      initial: nom === '' ? null : Array.from(nom)[0].toLocaleUpperCase('fr'),
      member_since: a.owner.created_at,
    },
  };
}

/** L'annonce telle que les visiteurs la verront dans les résultats. */
export function carteApercu(m: ModeleAnnonce, nomQuartier: string, photo: PhotoCarte | null): Carte {
  const mois = auMois(m);
  const nuit = aLaNuit(m);
  const loyer = mois ? nombre(m.price_month) : null;
  const commission = avecCommission(m) ? nombre(m.agent_commission) : null;
  const entree =
    loyer === null ? null : calculerEntree(loyer, nombre(m.advance_months) ?? 0, nombre(m.deposit_months) ?? 0, commission);
  return {
    reference: '',
    slug: '',
    title: m.title.trim() || titrePropose(m.type, m.furnished, nomQuartier),
    type: m.type ?? 'chambre',
    furnished: m.furnished === true,
    publisher: m.publisher ?? 'proprietaire',
    ville: { slug: m.ville, name: m.ville === VILLE_PAR_DEFAUT ? NOM_VILLE_PAR_DEFAUT : m.ville },
    quartier: m.quartier_propose === null ? { slug: m.quartier ?? '', name: nomQuartier, status: 'valide' } : { slug: '', name: nomQuartier, status: 'propose' },
    photo,
    price_month: loyer,
    entry_total: entree?.total ?? null,
    commission: entree && commission !== null ? commission : null,
    price_night: nuit ? nombre(m.price_night) : null,
    price_week: nuit ? nombre(m.price_week) : null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}
