import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { Carte, Periode } from '../../api/modeles';
import { CarteAnnonce } from '../carte-annonce/carte-annonce';

/** Une rangée d'annonces qui défile à l'horizontale, avec « Tout voir » si elle a un lien. Rien sous `minimum` annonces. */
@Component({
  selector: 'bn-rangee',
  imports: [RouterLink, CarteAnnonce],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (annonces().length >= minimum()) {
      <section>
        <div class="tete">
          <h2>{{ titre() }}</h2>
          @if (lien(); as l) {
            <a class="tout-voir" [routerLink]="l" [queryParams]="parametres()" i18n="@@rangee.toutVoir"
              >Tout voir<span class="visuellement-cache">&nbsp;: {{ titre() }}</span></a
            >
          }
        </div>
        <ul class="liste">
          @for (annonce of annonces(); track annonce.reference; let i = $index) {
            <li><bn-carte-annonce [annonce]="annonce" [periode]="periode()" [sizes]="tailles" [prioritaire]="i < prioritaires()" /></li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .tete {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px 4px;
    }
    h2 {
      margin: 0;
      font-family: var(--f-display);
      font-size: 17px;
      font-weight: 700;
    }
    .tout-voir {
      flex: none;
      color: var(--green);
      font-size: 12.5px;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    /* Le haut et les côtés gardent la place du contour de focus des cartes. */
    .liste {
      display: flex;
      gap: 12px;
      margin: 0;
      padding: 6px 16px 18px;
      list-style: none;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory;
      scroll-padding-inline: 16px;
      scrollbar-width: none;
    }
    .liste::-webkit-scrollbar {
      display: none;
    }
    .liste > li {
      flex: none;
      width: 214px;
      scroll-snap-align: start;
    }
    @media (min-width: 900px) {
      .tete {
        padding: 0;
        margin-bottom: 8px;
      }
      h2 {
        font-size: 22px;
      }
      .tout-voir {
        font-size: 14.5px;
      }
      .liste {
        gap: 22px;
        margin: 0 -6px;
        padding: 6px 6px 10px;
        scroll-padding-inline: 6px;
        scrollbar-width: thin;
      }
      .liste::-webkit-scrollbar {
        display: initial;
      }
      .liste > li {
        width: calc((100% - 3 * 22px) / 4);
      }
    }
  `,
})
export class Rangee {
  readonly titre = input.required<string>();
  /** Le chemin de « Tout voir » ; sans lien, pas de « Tout voir ». */
  readonly lien = input<string | null>(null);
  /** Les paramètres de requête du lien « Tout voir ». */
  readonly parametres = input<Params>({});
  readonly annonces = input.required<Carte[]>();
  readonly periode = input.required<Periode>();
  readonly minimum = input(3);
  /** Les premières cartes dont la photo se charge tout de suite : celles d'une rangée visible dès l'arrivée sur la page. */
  readonly prioritaires = input(0);

  /** Une carte fait 214 px de large sur téléphone, un quart de la page sur ordinateur. */
  protected readonly tailles = '(min-width: 900px) 25vw, 214px';
}
