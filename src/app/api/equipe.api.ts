import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { API_BASE } from '../config';
import { AnnonceEquipe, MotifRefus, Page, QuartierPropose, SignalementEquipe, Tableau, User } from './modeles';

export type DecisionEquipe = 'accepter' | 'refuser' | 'masquer' | 'retirer' | 'remettre';

@Injectable({ providedIn: 'root' })
export class EquipeApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);

  tableau(): Observable<Tableau> {
    return this.http.get<Tableau>(`${this.base}/equipe/tableau`);
  }

  /** Les annonces à relire, les plus anciennes d'abord. */
  relecture(page: number): Observable<Page<AnnonceEquipe>> {
    return this.http.get<Page<AnnonceEquipe>>(`${this.base}/equipe/relecture`, { params: new HttpParams().set('page', page) });
  }

  motifs(): Observable<MotifRefus[]> {
    return this.http.get<{ data: MotifRefus[] }>(`${this.base}/equipe/motifs`).pipe(map((r) => r.data));
  }

  annonce(ref: string): Observable<AnnonceEquipe> {
    return this.http.get<AnnonceEquipe>(this.urlAnnonce(ref));
  }

  decider(ref: string, action: DecisionEquipe, corps?: { reason?: string; text?: string }): Observable<AnnonceEquipe> {
    return this.http.post<AnnonceEquipe>(`${this.urlAnnonce(ref)}/${action}`, corps ?? {});
  }

  /** Les annonces signalées, frais de visite en tête. */
  signalements(page: number): Observable<Page<SignalementEquipe>> {
    return this.http.get<Page<SignalementEquipe>>(`${this.base}/equipe/signalements`, { params: new HttpParams().set('page', page) });
  }

  classer(ref: string, text?: string): Observable<void> {
    return this.http.post<void>(`${this.urlAnnonce(ref)}/signalements/classer`, text ? { text } : {});
  }

  /** Les quartiers tapés par les bailleurs, par ville puis du plus ancien au plus récent. */
  quartiersProposes(): Observable<{ data: QuartierPropose[] }> {
    return this.http.get<{ data: QuartierPropose[] }>(`${this.base}/equipe/quartiers-proposes`);
  }

  /** Le quartier rejoint la liste de sa ville, sous ce nom (corrigé au besoin). */
  validerQuartier(id: number, name: string): Observable<void> {
    return this.http.post<void>(`${this.base}/equipe/quartiers-proposes/${id}/valider`, { name });
  }

  /** Le nom devient une autre écriture d'un quartier de la liste (son slug) ; ses annonces y passent. */
  rattacherQuartier(id: number, quartier: string): Observable<void> {
    return this.http.post<void>(`${this.base}/equipe/quartiers-proposes/${id}/rattacher`, { quartier });
  }

  /** Le nom n'entre pas dans la liste ; ses annonces le gardent. */
  refuserQuartier(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/equipe/quartiers-proposes/${id}/refuser`, {});
  }

  utilisateurs(telephone: string | null, page: number): Observable<Page<User>> {
    let params = new HttpParams().set('page', page);
    if (telephone) {
      params = params.set('telephone', telephone);
    }
    return this.http.get<Page<User>>(`${this.base}/equipe/utilisateurs`, { params });
  }

  bloquer(id: number): Observable<User> {
    return this.http.post<User>(`${this.base}/equipe/utilisateurs/${id}/bloquer`, {});
  }

  debloquer(id: number): Observable<User> {
    return this.http.post<User>(`${this.base}/equipe/utilisateurs/${id}/debloquer`, {});
  }

  membres(): Observable<User[]> {
    return this.http.get<{ data: User[] }>(`${this.base}/equipe/membres`).pipe(map((r) => r.data));
  }

  ajouterMembre(corps: { phone: string; first_name: string; last_name: string }): Observable<User> {
    return this.http.post<User>(`${this.base}/equipe/membres`, corps);
  }

  retirerMembre(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/equipe/membres/${id}`);
  }

  private urlAnnonce(ref: string): string {
    return `${this.base}/equipe/annonces/${encodeURIComponent(ref)}`;
  }
}
