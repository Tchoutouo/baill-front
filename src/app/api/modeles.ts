// Les types du contrat de l'API (plan du back, « Contrat de l'API »). Les noms des champs sont ceux de l'API.

export type Periode = 'mois' | 'nuit';
export type TypeLogement = 'chambre' | 'studio' | 'appartement' | 'maison';
export type Publieur = 'proprietaire' | 'agent';
export type StatutAnnonce = 'brouillon' | 'en_attente' | 'en_ligne' | 'refusee' | 'masquee' | 'louee' | 'retiree';
export type RaisonMasquage = 'disponibilite' | 'equipe';
export type Motif = 'frais_de_visite' | 'deja_loue' | 'prix_faux' | 'photos_fausses' | 'arnaque' | 'autre';
export type Role = 'super_admin' | 'admin' | 'annonceur';
export type StatutCompte = 'actif' | 'bloque';
/** D'où vient une annonce : le formulaire, le formulaire rempli avec l'aide, ou WhatsApp (projet 2). */
export type SourceAnnonce = 'formulaire' | 'assistant' | 'whatsapp';
/** D'où vient la valeur d'un champ lu : dite dans le message, vue sur les photos, ou proposée par l'aide. */
export type SourceChamp = 'dit' | 'vu' | 'propose';
export type MotifAlerte = 'numero_maison' | 'plaque' | 'personne' | 'document' | 'floue' | 'sombre';
/** Un quartier de la liste, tapé par un bailleur en attente de l'équipe, ou refusé par elle. */
export type StatutQuartier = 'valide' | 'propose' | 'refuse';
export type Decision =
  | 'accepte'
  | 'refuse'
  | 'modifications_acceptees'
  | 'modifications_refusees'
  | 'masque'
  | 'retire'
  | 'remis'
  | 'signalements_classes';

export interface TaillePhoto {
  w: number;
  url: string;
}

export interface PhotoCarte {
  color: string | null;
  width: number | null;
  height: number | null;
  sizes: TaillePhoto[];
}

export interface Photo extends PhotoCarte {
  token: string;
  status: 'en_cours' | 'prete' | 'echec';
}

export interface QuartierCourt {
  slug: string;
  name: string;
}

export interface VilleCourte {
  slug: string;
  name: string;
}

/** Une ville ouverte (GET /villes), avec le nombre de ses annonces en ligne. */
export interface Ville {
  slug: string;
  name: string;
  has_map: boolean;
  country: { code: string; name: string };
  listings: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Carte {
  reference: string;
  slug: string;
  title: string;
  type: TypeLogement;
  furnished: boolean;
  publisher: Publieur;
  ville: VilleCourte;
  /** Un quartier proposé ou refusé n'a ni page, ni chiffres, ni place sur la carte. */
  quartier: QuartierCourt & { status: StatutQuartier };
  /** La couverture. */
  photo: PhotoCarte | null;
  price_month: number | null;
  entry_total: number | null;
  /** Celle de l'agent, comprise dans entry_total ; null pour un propriétaire ou sans prix au mois. */
  commission: number | null;
  price_night: number | null;
  price_week: number | null;
  /** Si l'arrivée et le départ sont donnés et qu'il y a un prix par nuit. */
  stay: { nights: number; total: number } | null;
  published_at: string | null;
  confirmed_at: string | null;
  freshness_at: string | null;
}

export interface Equipement {
  code: string;
  label_fr: string;
  label_en: string;
}

/** L'argent à verser à l'entrée, tel que l'API le calcule. */
export interface EntreeCalculee {
  advance: number;
  deposit: number;
  commission: number | null;
  total: number;
}

export interface Entree extends EntreeCalculee {
  advance_months: number;
  deposit_months: number;
}

export interface Fiche extends Omit<Carte, 'quartier' | 'stay'> {
  /** map : position du quartier ou de son quartier de rattachement. */
  quartier: QuartierCourt & { status: StatutQuartier; map: Point | null };
  description: string;
  landmark: string | null;
  photos: PhotoCarte[];
  equipments: Equipement[];
  entry: Entree | null;
  stay_deposit: number | null;
  stay: { nights: number; nights_cost: number; deposit: number; total: number } | null;
  publisher_info: { kind: Publieur; first_name: string | null; initial: string | null; member_since: string | null };
}

export interface StatsOnglet {
  count: number;
  /** null sous 5 annonces. */
  median: number | null;
}

export interface Quartier {
  slug: string;
  name: string;
  /** Les autres façons d'écrire le nom, en minuscules. */
  aliases: string[];
  map: Point | null;
  /** Slug du quartier de rattachement. */
  parent: string | null;
  neighbors: QuartierCourt[];
  /** null pour un quartier rattaché. */
  stats: { mois: StatsOnglet; nuit: StatsOnglet } | null;
}

export interface MetaPage {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface Page<T> {
  data: T[];
  meta: MetaPage;
}

export type FiltreRetirable = 'type' | 'meuble' | 'quartier' | 'min' | 'max' | 'equipements';

export interface PageRecherche {
  data: Carte[];
  meta: MetaPage & {
    tabs: { mois: number; nuit: number };
    /** null dès que la liste a un résultat. */
    neighbors: { quartiers: QuartierCourt[]; data: Carte[] } | null;
    /** Pour chaque filtre présent, le nombre d'annonces sans ce seul filtre ; null dès que la liste a un résultat. */
    without_filter: Partial<Record<FiltreRetirable, number>> | null;
  };
}

/** Les filtres de la recherche, tels que l'adresse de la page les porte (tâche 7). */
export interface Filtres {
  /** Le slug de la ville ; `yaounde` quand l'adresse n'en dit rien. */
  ville: string;
  periode: Periode;
  type: TypeLogement | null;
  meuble: boolean | null;
  quartier: string[];
  min: number | null;
  max: number | null;
  equipements: string[];
  arrivee: string | null;
  depart: string | null;
}

/** Les filtres compris dans une phrase (« comprendre »). */
export interface FiltresCompris {
  periode: Periode | null;
  type: TypeLogement | null;
  meuble: boolean | null;
  quartier: QuartierCourt[];
  min: number | null;
  max: number | null;
  arrivee: string | null;
  depart: string | null;
  nuits: number | null;
  equipements: string[];
  non_compris: string;
}

export interface Comprehension {
  filters: FiltresCompris;
  source: 'regles' | 'regles+ia';
  tabs: { mois: number; nuit: number };
  /** La ville utilisée : celle nommée dans la phrase, sinon celle demandée. */
  ville: string;
}

export interface User {
  id: number;
  /** Null pour un compte créé avec Google ou un email. */
  phone: string | null;
  /** Les numéros confirmés par SMS (+237…) : réponses du compte connecté seulement. */
  confirmed_phones?: string[];
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  email_verified: boolean;
  role: Role;
  locale: string;
  created_at: string | null;
  /** Listes de l'équipe seulement. */
  status?: StatutCompte;
  listings_count?: number;
}

/** Les champs d'une annonce que le bailleur remplit (tâche 9 du back). */
export interface ChampsAnnonce {
  publisher: Publieur;
  furnished: boolean;
  type: TypeLogement;
  /** Slug d'un quartier de la liste ; null quand le quartier est tapé. */
  quartier: string | null;
  /** Le nom d'un quartier hors de la liste, tapé par le bailleur ; null pour un quartier de la liste. */
  quartier_propose: string | null;
  /** À la création : la ville du quartier (Yaoundé sans ville). Une annonce ne change pas de ville. */
  ville?: string;
  landmark: string | null;
  /** Jetons des photos, dans l'ordre. */
  photos: string[];
  price_month: number | null;
  advance_months: number | null;
  deposit_months: number | null;
  agent_commission: number | null;
  price_night: number | null;
  price_week: number | null;
  stay_deposit: number | null;
  /** Codes des équipements. */
  equipments: string[];
  title: string;
  description: string;
  whatsapp_phone: string | null;
  call_phone: string | null;
  /** À la création seulement : `assistant` si l'aide a rempli au moins un champ. */
  source?: 'formulaire' | 'assistant';
}

export interface AnnonceBailleur extends Omit<ChampsAnnonce, 'photos' | 'source' | 'ville'> {
  photos: Photo[];
  /** Le slug de la ville de l'annonce. */
  ville: string;
  /** L'état du quartier de la version proposée. */
  quartier_status: StatutQuartier;
  source: SourceAnnonce;
  reference: string;
  slug: string;
  status: StatutAnnonce;
  hidden_reason: RaisonMasquage | null;
  refusal: { code: string; label: string | null; text: string | null } | null;
  pending: { fields: string[]; since: string | null } | null;
  counters: { views: number; whatsapp: number; calls: number };
  entry: EntreeCalculee | null;
  submitted_at: string | null;
  published_at: string | null;
  confirmed_at: string | null;
  /** Date du masquage sans confirmation. */
  confirm_before: string | null;
}

export interface Proprietaire {
  id: number;
  phone: string | null;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  status: StatutCompte;
}

export interface AnnonceEquipe extends AnnonceBailleur {
  owner: Proprietaire & { created_at: string | null };
  /** Valeurs en ligne des champs en relecture. */
  live: Partial<Omit<ChampsAnnonce, 'photos'> & { photos: Photo[] }> | null;
  history: {
    decision: Decision;
    reason_code: string | null;
    reason_text: string | null;
    /** null pour une action du bailleur ou du système. */
    by: { first_name: string | null; last_name: string | null } | null;
    at: string | null;
  }[];
  open_reports: number;
}

export interface SignalementEquipe {
  annonce: { reference: string; title: string; status: StatutAnnonce; hidden_reason: RaisonMasquage | null; owner: Proprietaire };
  reports: { reason: Motif; comment: string | null; reporter_phone: string | null; created_at: string | null }[];
  visit_fee: boolean;
  since: string | null;
}

export interface Tableau {
  en_ligne: number;
  en_attente: number;
  signalements_ouverts: number;
  contacts_semaine: number;
  quartiers_proposes: number;
}

/** Un quartier tapé par un bailleur, en attente de l'équipe (GET equipe/quartiers-proposes). */
export interface QuartierPropose {
  id: number;
  name: string;
  ville: { slug: string; name: string };
  /** Les annonces qui portent ce nom. */
  listings: number;
  since: string;
}

export interface MotifRefus {
  code: string;
  label_fr: string;
  label_en: string;
}

export interface LienConfirmation {
  reference: string;
  title: string;
  type: TypeLogement;
  quartier: QuartierCourt;
  status: StatutAnnonce;
  hidden_reason: RaisonMasquage | null;
}

export interface PlanDuSite {
  quartiers: { ville: string; slug: string }[];
  annonces: { reference: string; slug: string; ville: string; quartier: string; updated_at: string | null }[];
}

/** Ce que l'aide à la publication peut faire en ce moment (GET publication/aide). */
export interface AideIa {
  lecture: boolean;
  voix: boolean;
  whatsapp: string | null;
}

export interface ChampLu<T> {
  valeur: T;
  source: SourceChamp;
}

/** La liste des équipements lus : `source` vaut pour la liste, `sources` code par code (cité ou vu). */
export interface EquipementsLus extends ChampLu<string[]> {
  sources?: Partial<Record<string, SourceChamp>>;
}

/** Les champs que la lecture a pu remplir ; un champ absent n'a pas été trouvé. */
export interface ChampsLus {
  publisher?: ChampLu<Publieur>;
  furnished?: ChampLu<boolean>;
  location?: ChampLu<'mois' | 'nuit' | 'les_deux'>;
  type?: ChampLu<TypeLogement>;
  quartier?: ChampLu<string>;
  /** La ville, quand le message en nomme une. */
  ville?: ChampLu<string>;
  landmark?: ChampLu<string>;
  price_month?: ChampLu<number>;
  advance_months?: ChampLu<number>;
  deposit_months?: ChampLu<number>;
  agent_commission?: ChampLu<number>;
  price_night?: ChampLu<number>;
  price_week?: ChampLu<number>;
  stay_deposit?: ChampLu<number>;
  equipments?: EquipementsLus;
  title?: ChampLu<string>;
  description?: ChampLu<string>;
}

export interface AlertePhoto {
  /** Jeton de la photo. */
  photo: string;
  motif: MotifAlerte;
}

/** La lecture des photos et du message (POST publication/lecture). */
export interface Lecture {
  champs: ChampsLus;
  /** Jeton de la photo proposée en couverture. */
  couverture: string | null;
  alertes: AlertePhoto[];
  /** Faux quand seules les règles ont lu le message (IA indisponible). */
  ia: boolean;
}
