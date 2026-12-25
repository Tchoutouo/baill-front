import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../config';
import { Comprehension } from './modeles';

@Injectable({ providedIn: 'root' })
export class RechercheApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  /** Les filtres compris dans une phrase, et le nombre d'annonces par onglet. */
  comprendre(phrase: string): Observable<Comprehension> {
    return this.http.post<Comprehension>(`${this.base}/recherche/comprendre`, { phrase, ville: 'yaounde' });
  }
}
