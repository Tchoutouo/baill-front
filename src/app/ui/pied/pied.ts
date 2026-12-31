import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, LOCALE_ID, PLATFORM_ID, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReferentielService } from '../../api/referentiel.service';
import { InstallationService } from '../../commun/installation.service';
import { AIDE_WHATSAPP } from '../../config';
import { urlCourante } from '../../commun/url-courante';
import { paramsVille } from '../../regles/filtres-url';
import { estAnglais, urlAutreLangue } from '../../regles/langue';
import { ordreAlphabetique } from '../../regles/quartiers';
import { lienAide } from '../../regles/whatsapp';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';
import { Feuille } from '../feuille/feuille';
import { Icone } from '../icone/icone';

/**
 * Le pied de page : les quartiers de la carte de Yaoundé, les villes qui ont des annonces, les pages de BailleurNet
 * (avec « Installer l'application » quand le navigateur le permet), la langue.
 */
@Component({
  selector: 'bn-pied',
  imports: [RouterLink, Feuille, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="pied">
      <div class="colonnes">
        <div>
          <h2 i18n="@@pied.quartiers">Quartiers à Yaoundé</h2>
          <ul class="quartiers">
            @for (q of quartiers(); track q.slug) {
              <li><a [routerLink]="['/yaounde', q.slug]">{{ q.name }}</a></li>
            }
          </ul>
        </div>
        <div>
          <h2 i18n="@@pied.villes">Villes</h2>
          <ul class="villes">
            @for (v of villes(); track v.slug) {
              <li><a routerLink="/recherche" [queryParams]="v.params">{{ v.nom }}</a></li>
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
            @if (installable()) {
              <li><button type="button" class="lien" (click)="installer()" i18n="@@pied.installer">Installer l'application</button></li>
            }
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
        <span i18n="@@pied.lieu">BailleurNet, Cameroun</span>
        <a routerLink="/publier" i18n="@@entete.publier">Publier une annonce</a>
      </div>
    </footer>
    <!-- Sur iPhone, pas d'invite : le geste, comme sur la carte de l'accueil. -->
    @if (installable() === 'ios') {
      <bn-feuille #feuille titre="Installer l'application" i18n-titre="@@pied.installer">
        <p class="geste" i18n="@@installer.ios">Touchez le bouton Partager <bn-icone class="partager" nom="i-share" />, puis «&nbsp;Sur l'écran d'accueil&nbsp;».</p>
      </bn-feuille>
    }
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
      grid-template-columns: 2fr 1fr 1fr 1fr;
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
    /* Un bouton qui se lit comme les liens de la colonne. */
    .lien {
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    a:hover,
    .lien:hover {
      color: #fff;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    /* Le vert du focus ne se voit pas sur le vert foncé. */
    a:focus-visible,
    .lien:focus-visible {
      outline-color: #fff;
    }
    .geste {
      margin: 0;
      padding: 0 20px 24px;
      color: var(--ink);
      font-size: 15px;
      line-height: 1.5;
    }
    .partager {
      width: 1.15em;
      height: 1.15em;
      vertical-align: -0.2em;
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

  private readonly installation = inject(InstallationService);
  private readonly feuille = viewChild<Feuille>('feuille');

  protected readonly anglais = estAnglais(this.locale);
  protected readonly quartiers = this.referentiel.quartiersCarteDe(VILLE_PAR_DEFAUT);
  /** Les villes qui ont des annonces, par nom ; Yaoundé, la ville par défaut, mène à la recherche sans paramètre. */
  protected readonly villes = computed(() =>
    this.referentiel
      .villes()
      .filter((v) => v.listings > 0)
      .sort((a, b) => ordreAlphabetique(a.name, b.name))
      .map((v) => ({ slug: v.slug, nom: v.name, params: paramsVille(v.slug) })),
  );

  /** Après le premier rendu du navigateur : la page du serveur n'a pas de bouton, l'hydratation non plus. */
  private readonly rendu = signal(false);
  /** Comment installer ici : l'invite du navigateur, le geste sur iPhone, ou rien (installée, serveur, autre). */
  protected readonly installable = computed<'invite' | 'ios' | null>(() => {
    if (!this.rendu() || this.installation.estInstallee) {
      return null;
    }
    return this.installation.invite() ? 'invite' : this.installation.estIos ? 'ios' : null;
  });
  protected readonly lienLangue = computed(() => urlAutreLangue(this.url(), this.locale));
  protected readonly lienWhatsapp = lienAide(this.aide);

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      afterNextRender(() => this.rendu.set(true));
    }
  }

  protected installer(): void {
    if (this.installable() === 'ios') {
      this.feuille()?.ouvrir();
    } else {
      void this.installation.installer();
    }
  }
}
