import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { API_BASE } from '../config';
import { AnnonceBailleur, ChampsAnnonce } from './modeles';

export type ActionBailleur = 'libre' | 'louee' | 'retirer' | 'renvoyer';

@Injectable({ providedIn: 'root' })
export class BailleurApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  /** Les annonces du bailleur connecté, sans les retirées. */
  liste(): Observable<AnnonceBailleur[]> {
    return this.http.get<{ data: AnnonceBailleur[] }>(`${this.base}/bailleur/annonces`).pipe(map((r) => r.data));
  }

  lire(ref: string): Observable<AnnonceBailleur> {
    return this.http.get<AnnonceBailleur>(this.url(ref));
  }

  creer(champs: ChampsAnnonce & { consent: true }): Observable<AnnonceBailleur> {
    return this.http.post<AnnonceBailleur>(`${this.base}/bailleur/annonces`, champs);
  }

  /** N'envoie que les champs modifiés. */
  modifier(ref: string, champs: Partial<ChampsAnnonce>): Observable<AnnonceBailleur> {
    return this.http.patch<AnnonceBailleur>(this.url(ref), champs);
  }

  action(ref: string, a: ActionBailleur): Observable<AnnonceBailleur> {
    return this.http.post<AnnonceBailleur>(`${this.url(ref)}/${a}`, {});
  }

  private url(ref: string): string {
    return `${this.base}/bailleur/annonces/${encodeURIComponent(ref)}`;
  }
}
