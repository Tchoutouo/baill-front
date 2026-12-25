import { afterNextRender, inject, Injectable, InjectionToken, LOCALE_ID, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';

/** Ce que le service utilise de la reconnaissance vocale du navigateur (Web Speech API). */
export interface Reconnaissance {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type FabriqueReconnaissance = new () => Reconnaissance;

/** Le constructeur de la reconnaissance vocale, ou null : SpeechRecognition, ou webkitSpeechRecognition (Chrome, Safari). */
export const FABRIQUE_RECONNAISSANCE = new InjectionToken<FabriqueReconnaissance | null>('FABRIQUE_RECONNAISSANCE', {
  providedIn: 'root',
  factory: () => {
    const g = globalThis as { SpeechRecognition?: FabriqueReconnaissance; webkitSpeechRecognition?: FabriqueReconnaissance };
    return g.SpeechRecognition ?? g.webkitSpeechRecognition ?? null;
  },
});

/** La dictée de la recherche. */
@Injectable({ providedIn: 'root' })
export class VoixService {
  private readonly fabrique = inject(FABRIQUE_RECONNAISSANCE);
  private readonly langue = inject(LOCALE_ID).startsWith('en') ? 'en-GB' : 'fr-FR';
  private readonly etat = signal(false);
  private courante: Reconnaissance | null = null;

  /** Vrai dans le navigateur, après le premier rendu, si la reconnaissance vocale existe : le HTML du serveur n'a jamais le micro. */
  readonly disponible = this.etat.asReadonly();

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID)) && this.fabrique !== null) {
      afterNextRender(() => this.etat.set(true));
    }
  }

  /** Le texte reconnu au fil de la dictée ; se termine avec elle. Se désabonner coupe le micro. */
  ecouter(): Observable<string> {
    return new Observable<string>((abonne) => {
      if (this.fabrique === null) {
        abonne.error(new Error('Reconnaissance vocale indisponible.'));
        return;
      }
      this.courante?.abort();
      let finie = false;
      const r = new this.fabrique();
      this.courante = r;
      r.lang = this.langue;
      r.interimResults = true;
      r.onresult = (e) => {
        abonne.next(
          Array.from(e.results, (resultat) => resultat[0]?.transcript ?? '')
            .join('')
            .trim(),
        );
      };
      r.onerror = (e) => {
        finie = true;
        abonne.error(new Error(`Dictée interrompue : ${e.error}`));
      };
      r.onend = () => {
        finie = true;
        abonne.complete();
      };
      try {
        r.start();
      } catch (e) {
        finie = true;
        abonne.error(e);
      }
      return () => {
        if (this.courante === r) {
          this.courante = null;
        }
        if (!finie) {
          r.abort();
        }
      };
    });
  }

  /** Arrête d'écouter ; le texte déjà reconnu arrive encore, puis la dictée se termine. */
  arreter(): void {
    this.courante?.stop();
  }
}
