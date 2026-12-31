import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { urlCourante } from '../../commun/url-courante';
import { estCheminQuartier } from '../../regles/villes';
import { Icone } from '../icone/icone';

/** Les pages où « Explorer » est l'onglet actif, comme dans les maquettes : l'accueil, les résultats, les quartiers de chaque ville. */
export function dansExplorer(url: string): boolean {
  const chemin = url.split(/[?#]/)[0];
  return chemin === '/' || chemin === '/recherche' || estCheminQuartier(chemin.split('/').slice(1));
}

/** Sur une fiche, la barre « Contacter » prend la place de la barre des onglets. */
export function surFiche(url: string): boolean {
  return url.split(/[?#]/)[0].startsWith('/annonce/');
}

/**
 * Les pages qui ont leur propre barre en bas : la publication (« Continuer », « Envoyer l'annonce ») et la modification
 * d'une annonce (« Enregistrer les modifications »).
 */
export function avecSaBarre(url: string): boolean {
  const chemin = url.split(/[?#]/)[0];
  return chemin === '/publier' || /^\/compte\/annonces\/[^/]+$/.test(chemin);
}

/** La barre du bas des petits écrans (moins de 900 px), fixée en bas, au-dessus de la zone du geste d'accueil. */
@Component({
  selector: 'bn-barre-mobile',
  imports: [RouterLink, RouterLinkActive, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.cachee]': 'cachee()' },
  // Cachée, la barre ne crée pas ses liens : rien à rendre ni à hydrater sur une fiche, où elle coûtait 20 ms.
  template: `
    @if (!cachee()) {
      <nav class="barre" aria-label="Navigation principale" i18n-aria-label="@@entete.navigation">
        <a routerLink="/" [class.on]="explorer()" [attr.aria-current]="explorer() ? 'page' : null">
          <bn-icone nom="i-compass" /><span i18n="@@barre.explorer">Explorer</span>
        </a>
        <a routerLink="/favoris" routerLinkActive="on" ariaCurrentWhenActive="page">
          <bn-icone nom="i-heart" /><span i18n="@@barre.favoris">Favoris</span>
        </a>
        <a class="plus" routerLink="/publier" routerLinkActive="on" ariaCurrentWhenActive="page">
          <bn-icone nom="i-plus" /><span i18n="@@barre.publier">Publier</span>
        </a>
        <a routerLink="/compte" routerLinkActive="on" ariaCurrentWhenActive="page">
          <bn-icone nom="i-user" /><span i18n="@@barre.profil">Profil</span>
        </a>
      </nav>
    }
  `,
  styles: `
    :host {
      display: none;
    }
    .barre {
      height: calc(66px + env(safe-area-inset-bottom));
      padding-bottom: calc(4px + env(safe-area-inset-bottom));
      background: #fff;
      border-top: 1px solid var(--line);
      display: flex;
      justify-content: space-around;
      align-items: center;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--slate);
    }
    a {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      min-width: 64px;
      padding: 4px 0;
    }
    a.on {
      color: var(--green);
    }
    bn-icone {
      width: 22px;
      height: 22px;
    }
    .plus bn-icone {
      background: var(--green);
      color: #fff;
      border-radius: 10px;
      padding: 5px;
      width: 32px;
      height: 32px;
      margin: -5px 0;
    }
    @media (max-width: 899.98px) {
      :host {
        display: block;
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 20;
      }
    }
    :host(.cachee) {
      display: none;
    }
  `,
})
export class BarreMobile {
  private readonly url = urlCourante();
  protected readonly explorer = computed(() => dansExplorer(this.url()));
  protected readonly cachee = computed(() => surFiche(this.url()) || avecSaBarre(this.url()));
}
