import { HttpClient } from '@angular/common/http';
import { inject, Injectable, LOCALE_ID } from '@angular/core';
import { catchError, map, Observable, of, timeout } from 'rxjs';
import { API_BASE } from '../config';
import { AideIa, Lecture } from './modeles';

/** Sans réponse en 3 s, la page s'ouvre comme avant le projet 2 : l'aide ne doit jamais retarder la publication. */
const DELAI_AIDE = 3_000;

const SANS_AIDE: AideIa = { lecture: false, voix: false, whatsapp: null };

/** Le nom du fichier de la note : le serveur reconnaît le format à son extension et à son contenu. */
function nomDeLaNote(type: string): string {
  if (type.includes('mp4')) {
    return 'note.mp4';
  }
  return type.includes('ogg') ? 'note.ogg' : 'note.webm';
}

@Injectable({ providedIn: 'root' })
export class PublicationApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE);
  private readonly locale = inject(LOCALE_ID).toLowerCase().startsWith('en') ? 'en' : 'fr';

  /** Ce que l'aide peut faire ; toute erreur, ou 3 s sans réponse, rend « rien ». */
  aide(): Observable<AideIa> {
    return this.http.get<AideIa>(`${this.base}/publication/aide`).pipe(
      timeout(DELAI_AIDE),
      catchError(() => of(SANS_AIDE)),
    );
  }

  /** Envoie une note vocale ; rend le texte transcrit. La durée est en secondes. */
  transcrire(note: Blob, duree: number): Observable<string> {
    const corps = new FormData();
    corps.append('note', note, nomDeLaNote(note.type));
    corps.append('duree', String(Math.trunc(duree)));
    return this.http.post<{ texte: string }>(`${this.base}/notes-vocales`, corps).pipe(map((r) => r.texte));
  }

  /** Lit les photos (par leurs jetons) et le message, dans la langue de l'app. */
  /** La ville guide la lecture du quartier ; une ville nommée dans le message passe avant (conception 5.7). */
  lire(photos: string[], texte: string, ville: string): Observable<Lecture> {
    return this.http.post<Lecture>(`${this.base}/publication/lecture`, { photos, texte, ville, locale: this.locale });
  }
}
