import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReferentielService } from '../../api/referentiel.service';
import { AIDE_WHATSAPP } from '../../config';
import { urlCourante } from '../../commun/url-courante';
import { estAnglais, urlAutreLangue } from '../../regles/langue';
import { lienAide } from '../../regles/whatsapp';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';

/** Le pied de page : les quartiers de la carte, les pages de BailleurNet, la langue. */
@Component({
  selector: 'bn-pied',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="pied">
      <div class="colonnes">
        <div>
          <h2 i18n="@@pied.quartiers">Quartiers</h2>
          <ul class="quartiers">
            @for (q of quartiers(); track q.slug) {
              <li><a [routerLink]="['/yaounde', q.slug]">{{ q.name }}</a></li>
            }
          </ul>
        </div>
        <div>
          <h2>BailleurNet</h2>
          <ul>
            <li><a routerLink="/comment-ca-marche" i18n="@@pied.apropos">À propos</a></li>
            @if (lienWhatsapp; as lien) {
              <li><a [href]="lien" target="_blank" rel="noopener" i18n="@@pied.whatsapp">Aide sur WhatsApp</a></li>
            }
            <li><a routerLink="/comment-ca-marche" fragment="signaler" i18n="@@pied.signaler">Comment signaler une annonce</a></li>
            <li><a routerLink="/conditions" i18n="@@pied.conditions">Conditions d'utilisation</a></li>
            <li><a routerLink="/confidentialite" i18n="@@pied.confidentialite">Confidentialité</a></li>
          </ul>
        </div>
        <div class="langue">
          <h2 i18n="@@pied.langue">Langue</h2>
          <ul>
            @if (anglais) {
              <li><a [href]="lienLangue()" lang="fr" hreflang="fr">Français</a></li>
              <li><b aria-current="true">English</b></li>
            } @else {
              <li><b aria-current="true">Français</b></li>
              <li><a [href]="lienLangue()" lang="en" hreflang="en">English</a></li>
            }
          </ul>
        </div>
      </div>
      <div class="fin">
        <span>BailleurNet, Yaoundé</span>
        <a routerLink="/publier" i18n="@@entete.publier">Publier une annonce</a>
      </div>
    </footer>
  `,
  styles: `
    :host {
      display: block;
    }
    .pied {
      background: var(--green-deep);
      color: #d5e8db;
      padding: 40px 40px 26px;
    }
    .colonnes {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      gap: 40px;
    }
    h2 {
      font-family: var(--f-display);
      font-size: 17px;
      color: #fff;
      margin: 0 0 12px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      font-size: 14.5px;
      line-height: 2;
    }
    .quartiers {
      columns: 2;
      column-gap: 28px;
    }
    .langue b {
      color: #fff;
    }
    a:hover {
      color: #fff;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    /* Le vert du focus ne se voit pas sur le vert foncé. */
    a:focus-visible {
      outline-color: #fff;
    }
    .fin {
      margin-top: 30px;
      padding-top: 16px;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      font-size: 13.5px;
      color: #a9c7b4;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 24px;
      justify-content: space-between;
    }
    @media (max-width: 899.98px) {
      .pied {
        padding: 32px 20px 24px;
      }
      .colonnes {
        grid-template-columns: 1fr 1fr;
        gap: 28px 24px;
      }
      .colonnes > :first-child {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class Pied {
  private readonly referentiel = inject(ReferentielService);
  private readonly locale = inject(LOCALE_ID);
  private readonly aide = inject(AIDE_WHATSAPP);
  private readonly url = urlCourante();

  protected readonly anglais = estAnglais(this.locale);
  protected readonly quartiers = this.referentiel.quartiersCarteDe(VILLE_PAR_DEFAUT);
  protected readonly lienLangue = computed(() => urlAutreLangue(this.url(), this.locale));
  protected readonly lienWhatsapp = lienAide(this.aide);
}
