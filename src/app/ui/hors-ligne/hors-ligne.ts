import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, inject, PLATFORM_ID, signal } from '@angular/core';

/**
 * La bande « hors connexion », en haut de la page tant que la connexion manque. Rien sur le serveur.
 * La zone role="status" est toujours là : un message qui y arrive est lu par les lecteurs d'écran.
 */
@Component({
  selector: 'bn-hors-ligne',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status">
      @if (horsLigne()) {
        <p class="bande" i18n="@@horsLigne.bande">Vous êtes hors connexion. Les annonces que vous avez déjà ouvertes restent consultables.</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 25;
    }
    .bande {
      margin: 0;
      padding: max(10px, env(safe-area-inset-top, 0px)) 16px 10px;
      background: var(--ink);
      color: #fff;
      font-size: 14px;
      line-height: 1.4;
      text-align: center;
    }
  `,
})
export class HorsLigne {
  protected readonly horsLigne = signal(false);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return;
    }
    const perdue = () => this.horsLigne.set(true);
    const retrouvee = () => this.horsLigne.set(false);
    window.addEventListener('offline', perdue);
    window.addEventListener('online', retrouvee);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('offline', perdue);
      window.removeEventListener('online', retrouvee);
    });
    // Ouverte sans connexion (l'app installée, depuis le cache) : aucun événement « offline » ne viendra.
    afterNextRender(() => {
      if (navigator.onLine === false) {
        perdue();
      }
    });
  }
}
