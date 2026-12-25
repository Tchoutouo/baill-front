import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../config';
import { LienConfirmation } from './modeles';

/** Les liens de confirmation de disponibilité envoyés par SMS. */
@Injectable({ providedIn: 'root' })
export class ConfirmationApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  lire(token: string): Observable<LienConfirmation> {
    return this.http.get<LienConfirmation>(this.url(token));
  }

  repondre(token: string, reponse: 'libre' | 'louee'): Observable<LienConfirmation> {
    return this.http.post<LienConfirmation>(this.url(token), { reponse });
  }

  private url(token: string): string {
    return `${this.base}/confirmation/${encodeURIComponent(token)}`;
  }
}
