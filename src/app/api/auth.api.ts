import { HttpClient, HttpParams } from '@angular/common/http';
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

export interface CorpsInscription {
  first_name: string;
  last_name: string;
  /** L'email en minuscules, ou le numéro au format +237… */
  identifiant: string;
  password: string;
  locale: string;
}

/** La même réponse, que l'identifiant ait un compte ou non. */
export type ReponseOubli = { canal: 'email' } | { canal: 'sms'; expires_in: number; resend_in: number };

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

  /** Crée le compte ; l'API pose le cookie de session. */
  inscrire(corps: CorpsInscription): Observable<{ user: User; created: boolean }> {
    return this.http.post<{ user: User; created: boolean }>(`${this.base}/auth/inscription`, corps);
  }

  connecter(identifiant: string, password: string): Observable<{ user: User }> {
    return this.http.post<{ user: User }>(`${this.base}/auth/connexion`, { identifiant, password });
  }

  /** Le jeton d'identité que le bouton Google a donné. */
  google(credential: string, locale: string): Observable<{ user: User; created: boolean }> {
    return this.http.post<{ user: User; created: boolean }>(`${this.base}/auth/google`, { credential, locale });
  }

  /** « Mot de passe oublié » : un lien par email, ou un code par SMS pour un numéro. */
  oublie(identifiant: string, locale: string): Observable<ReponseOubli> {
    return this.http.post<ReponseOubli>(`${this.base}/auth/mot-de-passe/oublie`, { identifiant, locale });
  }

  /** Le nouveau mot de passe, avec le jeton du lien (email) ou le code reçu (numéro) ; ouvre la session. */
  nouveauMotDePasse(corps: { identifiant: string; password: string; token?: string; code?: string }): Observable<{ user: User }> {
    return this.http.post<{ user: User }>(`${this.base}/auth/mot-de-passe/nouveau`, corps);
  }

  /** Le lien de confirmation reçu par email : l'expiration et la signature restent dans l'adresse, signée par l'API. */
  confirmerEmail(id: string, hash: string, expires: string, signature: string): Observable<{ email_verified: boolean }> {
    const params = new HttpParams().set('expires', expires).set('signature', signature);
    return this.http.post<{ email_verified: boolean }>(`${this.base}/email/${encodeURIComponent(id)}/${encodeURIComponent(hash)}`, {}, { params });
  }

  renvoyerEmail(): Observable<void> {
    return this.http.post<void>(`${this.base}/moi/email/renvoyer`, {});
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
