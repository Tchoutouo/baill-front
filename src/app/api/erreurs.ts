import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';

/** Toute erreur d'un appel à l'API, sous une seule forme. */
export class ErreurApi extends Error {
  constructor(
    /** 0 quand l'API n'a pas répondu (réseau, délai). */
    readonly statut: number,
    /** Le « code » de la réponse (code_invalide, trop_de_demandes…), « reseau », « delai », ou null. */
    readonly code: string | null,
    message: string,
    /** Erreurs de validation, champ par champ. */
    readonly champs: Record<string, string[]> = {},
    /** Secondes à attendre (429). */
    readonly retryAfter: number | null = null,
    /** Le corps de la réponse (attempts_left, tokens…). */
    readonly donnees: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ErreurApi';
  }
}

function estObjet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function champsDepuis(v: unknown): Record<string, string[]> {
  if (!estObjet(v)) {
    return {};
  }
  const champs: Record<string, string[]> = {};
  for (const [nom, messages] of Object.entries(v)) {
    if (Array.isArray(messages)) {
      champs[nom] = messages.filter((m): m is string => typeof m === 'string');
    }
  }
  return champs;
}

function secondes(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

export function erreurDepuis(e: unknown): ErreurApi {
  if (e instanceof ErreurApi) {
    return e;
  }
  if (e instanceof TimeoutError) {
    return new ErreurApi(0, 'delai', "L'API n'a pas répondu à temps.");
  }
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) {
      return new ErreurApi(0, 'reseau', "L'API est injoignable.");
    }
    const corps = estObjet(e.error) ? e.error : null;
    if (corps === null) {
      return new ErreurApi(e.status, null, e.message);
    }
    return new ErreurApi(
      e.status,
      typeof corps['code'] === 'string' ? corps['code'] : null,
      typeof corps['message'] === 'string' ? corps['message'] : e.message,
      champsDepuis(corps['errors']),
      secondes(corps['retry_after']) ?? secondes(e.headers?.get('Retry-After')),
      corps,
    );
  }
  return new ErreurApi(0, null, e instanceof Error ? e.message : String(e));
}

export function estIntrouvable(e: ErreurApi): boolean {
  return e.statut === 404;
}

/** L'API n'a pas répondu, ou a échoué de son côté. */
export function estIndisponible(e: ErreurApi): boolean {
  return e.statut === 0 || e.statut >= 500;
}
