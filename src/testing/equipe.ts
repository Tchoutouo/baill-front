import { HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { AnnonceEquipe, MotifRefus, Page, SignalementEquipe, User } from '../app/api/modeles';
import { annonceBailleur } from './annonces';

/** Le bailleur des annonces de test : Brice Talla, actif, inscrit le 10 mars 2026. */
export const proprietaire = {
  id: 7,
  phone: '+237677001122' as string | null,
  email: null as string | null,
  first_name: 'Brice',
  last_name: 'Talla',
  status: 'actif' as const,
};

/** BN-4821 « Chambre moderne » à Melen, en attente de relecture, telle que l'API la rend à l'équipe. */
export function annonceEquipe(changements: Partial<AnnonceEquipe> = {}): AnnonceEquipe {
  return {
    ...annonceBailleur({
      status: 'en_attente',
      published_at: null,
      confirm_before: null,
      counters: { views: 0, whatsapp: 0, calls: 0 },
      entry: { advance: 50000, deposit: 25000, commission: null, total: 75000 },
    }),
    owner: { ...proprietaire, created_at: '2026-03-10T09:00:00+01:00' },
    live: null,
    history: [],
    open_reports: 0,
    ...changements,
  };
}

export const MOTIFS: MotifRefus[] = [
  { code: 'photos', label_fr: 'Photos floues ou absentes', label_en: 'Blurry or missing photos' },
  { code: 'autre', label_fr: 'Autre', label_en: 'Other' },
];

/** Les signalements ouverts de BN-4821 : des frais de visite demandés. */
export function signalementEquipe(changements: Partial<SignalementEquipe> = {}): SignalementEquipe {
  return {
    annonce: { reference: 'BN-4821', title: 'Chambre moderne', status: 'en_ligne', hidden_reason: null, owner: proprietaire },
    reports: [
      { reason: 'frais_de_visite', comment: 'On me demande 5 000 F pour visiter.', reporter_phone: '+237699000001', created_at: '2026-12-24T10:00:00+01:00' },
    ],
    visit_fee: true,
    since: '2026-12-24T10:00:00+01:00',
    ...changements,
  };
}

/** Nadine Mbarga, annonceuse active avec deux annonces. */
export function utilisateur(changements: Partial<User> = {}): User {
  return {
    id: 9,
    phone: '+237699123456',
    first_name: 'Nadine',
    last_name: 'Mbarga',
    email: null,
    email_verified: false,
    role: 'annonceur',
    locale: 'fr',
    created_at: '2026-05-02T10:00:00+01:00',
    status: 'actif',
    listings_count: 2,
    ...changements,
  };
}

export function unePage<T>(data: T[], meta: { current_page?: number; last_page?: number } = {}): Page<T> {
  return { data, meta: { current_page: meta.current_page ?? 1, last_page: meta.last_page ?? 1, per_page: 20, total: data.length } };
}

/** Une réponse d'erreur de l'API, sous la forme du contrat. */
export function refusApi(statut: number, code: string): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: statut, error: { code, message: `Réponse ${code}` } }));
}

export const tic = () => new Promise((r) => setTimeout(r));
export const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';

/** Le bouton dont le texte est exactement `nom`, dans `dans`. */
export function bouton(dans: ParentNode, nom: string): HTMLButtonElement {
  const b = [...dans.querySelectorAll<HTMLButtonElement>('button')].find((x) => propre(x.textContent) === nom);
  if (!b) {
    throw new Error(`Pas de bouton « ${nom} »`);
  }
  return b;
}

/** Le dialogue ouvert. */
export function dialogue(el: HTMLElement): HTMLDialogElement {
  const d = el.querySelector<HTMLDialogElement>('dialog[open]');
  if (!d) {
    throw new Error('Aucune feuille ouverte');
  }
  return d;
}

/** Tape dans un champ comme une personne : la valeur, puis l'événement input. */
export function taper(champ: HTMLInputElement | HTMLTextAreaElement, valeur: string): void {
  champ.value = valeur;
  champ.dispatchEvent(new Event('input', { bubbles: true }));
}

export function choisir(liste: HTMLSelectElement, valeur: string): void {
  liste.value = valeur;
  liste.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Le champ dont le libellé est exactement `nom`. */
export function champ<T extends HTMLElement = HTMLInputElement>(dans: ParentNode, nom: string): T {
  const label = [...dans.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
  const cible = label?.htmlFor ? dans.querySelector<T>(`[id="${label.htmlFor}"]`) : null;
  if (!cible) {
    throw new Error(`Pas de champ « ${nom} »`);
  }
  return cible;
}
