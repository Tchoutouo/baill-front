import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../config';
import { User } from './modeles';

export interface CorpsVerification {
  phone: string;
  code: string;
  first_name?: string;
  last_name?: string;
  locale?: string;
}

export interface CorpsMoi {
  first_name: string;
  last_name: string;
  email: string | null;
  locale: string;
}

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  /** Envoie un code par SMS ; expires_in et resend_in en secondes. */
  demanderCode(phone: string, locale: string): Observable<{ expires_in: number; resend_in: number }> {
    return this.http.post<{ expires_in: number; resend_in: number }>(`${this.base}/auth/code`, { phone, locale });
  }

  /** Vérifie le code ; l'API pose le cookie de session. */
  verifier(corps: CorpsVerification): Observable<{ user: User; created: boolean }> {
    return this.http.post<{ user: User; created: boolean }>(`${this.base}/auth/verifier`, corps);
  }

  deconnexion(): Observable<void> {
    return this.http.post<void>(`${this.base}/auth/deconnexion`, {});
  }

  moi(): Observable<User> {
    return this.http.get<User>(`${this.base}/moi`);
  }

  modifierMoi(corps: CorpsMoi): Observable<User> {
    return this.http.patch<User>(`${this.base}/moi`, corps);
  }
}
