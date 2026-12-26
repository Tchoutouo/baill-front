import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { GOOGLE_CLIENT_ID } from '../../config';

export type TexteGoogle = 'continue_with' | 'signup_with';

export interface OptionsBouton {
  langue: 'fr' | 'en';
  /** La largeur du formulaire, en pixels. */
  largeur: number;
  texte: TexteGoogle;
}

// Les quelques morceaux de Google Identity Services utilisés ici : pas de paquet de types pour si peu.
interface IdentiteGoogle {
  initialize(config: {
    client_id: string;
    callback: (reponse: { credential: string }) => void;
    ux_mode: 'popup';
    context: 'signin';
    locale: string;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: { type: 'standard'; theme: 'outline'; size: 'large'; shape: 'pill'; text: TexteGoogle; locale: string; width: number },
  ): void;
}

const SCRIPT = 'https://accounts.google.com/gsi/client';
const ID_SCRIPT = 'bn-google-gsi';
/** Au-delà, on fait sans Google : le formulaire reste là. */
const DELAI_MS = 10_000;
/** Les limites de largeur du bouton chez Google. */
const LARGEUR_MIN = 200;
const LARGEUR_MAX = 400;

/**
 * Le bouton « Continuer avec Google », qui ouvre une petite fenêtre : la page n'est jamais quittée.
 * Le script de Google n'est chargé qu'ici, dans le navigateur, au premier bouton affiché.
 */
@Injectable({ providedIn: 'root' })
export class GoogleIdentite {
  private readonly document = inject(DOCUMENT);
  private readonly clientId = inject(GOOGLE_CLIENT_ID).trim();

  /** Faux côté serveur ou sans identifiant Google : aucun bouton, aucun script. */
  readonly disponible = isPlatformBrowser(inject(PLATFORM_ID)) && this.clientId !== '';

  private chargement: Promise<IdentiteGoogle | null> | null = null;
  private initialise = false;
  /** Google n'a qu'un rappel par page : le jeton va au dernier bouton affiché. */
  private rappel: ((credential: string) => void) | null = null;

  /** Dessine le bouton dans `cible` ; false si Google n'est pas là (pas d'identifiant, script bloqué ou trop lent). */
  async afficherBouton(cible: HTMLElement, options: OptionsBouton, rappel: (credential: string) => void): Promise<boolean> {
    if (!this.disponible) {
      return false;
    }
    const google = await this.charger();
    if (google === null) {
      return false;
    }
    this.rappel = rappel;
    if (!this.initialise) {
      google.initialize({
        client_id: this.clientId,
        callback: ({ credential }) => this.rappel?.(credential),
        ux_mode: 'popup',
        context: 'signin',
        locale: options.langue,
      });
      this.initialise = true;
    }
    const largeur = Math.round(Math.min(LARGEUR_MAX, Math.max(LARGEUR_MIN, options.largeur)));
    google.renderButton(cible, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: options.texte,
      locale: options.langue,
      width: largeur,
    });
    return true;
  }

  private lire(): IdentiteGoogle | null {
    const fenetre = this.document.defaultView as (Window & { google?: { accounts?: { id?: IdentiteGoogle } } }) | null;
    return fenetre?.google?.accounts?.id ?? null;
  }

  private charger(): Promise<IdentiteGoogle | null> {
    this.chargement ??= new Promise<IdentiteGoogle | null>((resolve) => {
      const deja = this.lire();
      if (deja !== null) {
        resolve(deja);
        return;
      }
      const script = this.document.createElement('script');
      script.id = ID_SCRIPT;
      script.src = SCRIPT;
      script.async = true;
      let fini = false;
      const finir = (google: IdentiteGoogle | null) => {
        // Un événement tardif (après le délai) ne touche plus à rien : un nouvel essai a pu commencer.
        if (fini) {
          return;
        }
        fini = true;
        clearTimeout(minuteur);
        if (google === null) {
          // Un échec n'est pas gardé : le prochain bouton affiché retente.
          script.remove();
          this.chargement = null;
        }
        resolve(google);
      };
      const minuteur = setTimeout(() => finir(null), DELAI_MS);
      script.addEventListener('load', () => finir(this.lire()), { once: true });
      script.addEventListener('error', () => finir(null), { once: true });
      this.document.head.appendChild(script);
    });
    return this.chargement;
  }
}
