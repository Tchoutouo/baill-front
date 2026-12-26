import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../config';
import { User } from './modeles';

/** Confirmer par SMS un numéro WhatsApp, une fois par compte ; il faut être connecté. */
@Injectable({ providedIn: 'root' })
export class NumerosApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  /** Envoie un code par SMS au numéro (+237…) ; expires_in et resend_in en secondes. 409 deja_confirme s'il l'est. */
  demanderCode(phone: string): Observable<{ expires_in: number; resend_in: number }> {
    return this.http.post<{ expires_in: number; resend_in: number }>(`${this.base}/numeros/code`, { phone });
  }

  /** Le code reçu ; répond le compte, ce numéro dans sa liste des numéros confirmés. */
  confirmer(phone: string, code: string): Observable<{ user: User }> {
    return this.http.post<{ user: User }>(`${this.base}/numeros/confirmer`, { phone, code });
  }
}
