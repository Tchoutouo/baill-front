import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

/** La largeur à partir de laquelle la mise en page passe à celle de l'ordinateur ; la même que dans les feuilles de style. */
const REQUETE_LARGE = '(min-width: 900px)';

/** La taille de l'écran, pour ce que le CSS seul ne peut pas régler (le cadre de la carte, le focus). */
@Injectable({ providedIn: 'root' })
export class EcranService {
  private readonly etat = signal(false);

  /** Vrai à partir de 900 px ; faux sur le serveur, qui ne connaît pas l'écran. */
  readonly large = this.etat.asReadonly();

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID)) || typeof matchMedia !== 'function') {
      return;
    }
    const requete = matchMedia(REQUETE_LARGE);
    this.etat.set(requete.matches);
    const suivre = (e: { matches: boolean }) => this.etat.set(e.matches);
    requete.addEventListener('change', suivre);
    inject(DestroyRef).onDestroy(() => requete.removeEventListener('change', suivre));
  }
}
