import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../config';
import { erreurDepuis } from './erreurs';
import { Photo } from './modeles';

export type EnvoiPhoto = { etat: 'progression'; pourcentage: number } | { etat: 'fin'; photo: Photo };

/** Fabrique les XMLHttpRequest des envois : le backend fetch d'Angular ne donne pas la progression d'un envoi. */
export const FABRIQUE_XHR = new InjectionToken<() => XMLHttpRequest>('FABRIQUE_XHR', {
  providedIn: 'root',
  factory: () => () => new XMLHttpRequest(),
});

function json(texte: string): unknown {
  try {
    return texte === '' ? null : JSON.parse(texte);
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class PhotosApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);
  private readonly fabrique = inject(FABRIQUE_XHR);

  /** Envoie une photo : la progression, puis la photo créée. Se désabonner annule l'envoi. */
  envoyer(blob: Blob, nom: string): Observable<EnvoiPhoto> {
    return new Observable<EnvoiPhoto>((abonne) => {
      const url = `${this.base}/photos`;
      const xhr = this.fabrique();
      let termine = false;

      xhr.open('POST', url);
      // Même règle que credentialsInterceptor : le cookie pour toute requête vers l'API autre que GET.
      xhr.withCredentials = true;
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) {
          abonne.next({ etat: 'progression', pourcentage: Math.round((e.loaded / e.total) * 100) });
        }
      };
      xhr.onload = () => {
        termine = true;
        const corps = json(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && typeof corps === 'object' && corps !== null) {
          abonne.next({ etat: 'fin', photo: corps as Photo });
          abonne.complete();
        } else {
          abonne.error(erreurDepuis(new HttpErrorResponse({ status: xhr.status, error: corps ?? xhr.responseText, url })));
        }
      };
      xhr.onerror = () => {
        termine = true;
        abonne.error(erreurDepuis(new HttpErrorResponse({ status: 0, url })));
      };

      const formulaire = new FormData();
      formulaire.append('photo', blob, nom);
      xhr.send(formulaire);

      return () => {
        if (!termine) {
          xhr.abort();
        }
      };
    });
  }

  lire(token: string): Observable<Photo> {
    return this.http.get<Photo>(`${this.base}/photos/${encodeURIComponent(token)}`);
  }
}
