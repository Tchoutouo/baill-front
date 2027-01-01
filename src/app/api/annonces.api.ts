import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { API_BASE } from '../config';
import { Carte, Fiche, Filtres, Motif, PageRecherche, Periode, Quartier } from './modeles';
import { VILLE_PAR_DEFAUT } from '../regles/villes';

/** Au plus 50 références par appel à /annonces/lot. */
const LOT_MAX = 50;

@Injectable({ providedIn: 'root' })
export class AnnoncesApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  /** N'envoie que les filtres remplis. */
  rechercher(f: Filtres, page: number, parPage = 20): Observable<PageRecherche> {
    let params = new HttpParams();
    if (f.ville !== VILLE_PAR_DEFAUT) {
      params = params.set('ville', f.ville);
    }
    params = params.set('periode', f.periode);
    if (f.type) {
      params = params.set('type', f.type);
    }
    if (f.meuble !== null) {
      params = params.set('meuble', f.meuble ? '1' : '0');
    }
    if (f.quartier.length > 0) {
      params = params.set('quartier', f.quartier.join(','));
    }
    if (f.min !== null) {
      params = params.set('min', f.min);
    }
    if (f.max !== null) {
      params = params.set('max', f.max);
    }
    if (f.equipements.length > 0) {
      params = params.set('equipements', f.equipements.join(','));
    }
    if (f.arrivee) {
      params = params.set('arrivee', f.arrivee);
    }
    if (f.depart) {
      params = params.set('depart', f.depart);
    }
    params = params.set('page', page).set('par_page', parPage);
    return this.http.get<PageRecherche>(`${this.base}/annonces`, { params });
  }

  /** Les annonces en ligne parmi ces références, dans le même ordre. Aucun appel pour une liste vide. */
  lot(refs: string[]): Observable<Carte[]> {
    if (refs.length === 0) {
      return of([]);
    }
    const params = new HttpParams().set('refs', refs.slice(0, LOT_MAX).join(','));
    return this.http.get<{ data: Carte[] }>(`${this.base}/annonces/lot`, { params }).pipe(map((r) => r.data));
  }

  /** Un quartier de Yaoundé, ses voisins et ses chiffres. */
  quartier(ville: string, slug: string): Observable<Quartier> {
    return this.http.get<Quartier>(`${this.base}/villes/${encodeURIComponent(ville)}/quartiers/${encodeURIComponent(slug)}`);
  }

  fiche(ref: string, dates?: { arrivee: string; depart: string }): Observable<Fiche> {
    const params = dates ? new HttpParams().set('arrivee', dates.arrivee).set('depart', dates.depart) : undefined;
    return this.http.get<Fiche>(this.url(ref), { params });
  }

  similaires(ref: string, periode: Periode): Observable<Carte[]> {
    return this.http
      .get<{ data: Carte[] }>(`${this.url(ref)}/similaires`, { params: new HttpParams().set('periode', periode) })
      .pipe(map((r) => r.data));
  }

  vue(ref: string): Observable<void> {
    return this.http.post<void>(`${this.url(ref)}/vue`, {});
  }

  contact(ref: string, channel: 'whatsapp' | 'appel'): Observable<{ channel: string; phone: string }> {
    return this.http.post<{ channel: string; phone: string }>(`${this.url(ref)}/contact`, { channel });
  }

  signaler(ref: string, corps: { reason: Motif; comment?: string; phone?: string }): Observable<void> {
    return this.http.post<void>(`${this.url(ref)}/signalements`, corps);
  }

  private url(ref: string): string {
    return `${this.base}/annonces/${encodeURIComponent(ref)}`;
  }
}
