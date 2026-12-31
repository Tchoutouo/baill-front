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
  /** La ville nommée dans la phrase l'emporte sur `ville` ; la réponse dit celle utilisée. */
  comprendre(phrase: string, ville: string): Observable<Comprehension> {
    return this.http.post<Comprehension>(`${this.base}/recherche/comprendre`, { phrase, ville });
  }
}
