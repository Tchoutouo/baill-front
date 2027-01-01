import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { SessionService } from '../../commun/session.service';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { urlCourante } from '../../commun/url-courante';
import { paramsVille } from '../../regles/filtres-url';
import { estAnglais, urlAutreLangue } from '../../regles/langue';
import { Icone } from '../icone/icone';

/** Les onglets de recherche restent actifs quand d'autres filtres s'ajoutent à l'adresse. */
const ONGLET: IsActiveMatchOptions = { paths: 'exact', queryParams: 'subset', fragment: 'ignored', matrixParams: 'ignored' };

/**
 * L'en-tête des grands écrans (900 px et plus). Le lien de langue est un vrai lien : l'autre langue est une autre app.
 * Les noms de langue (EN, FR, English, Français) s'écrivent dans leur propre langue et ne se traduisent pas.
 */
@Component({
  selector: 'bn-en-tete',
  imports: [RouterLink, RouterLinkActive, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="en-tete" aria-label="Navigation principale" i18n-aria-label="@@entete.navigation">
      <a class="brand" routerLink="/"><span class="brand-mark"><bn-icone nom="i-key" /></span>BailleurNet</a>
      <div class="liens">
        <a routerLink="/recherche" [queryParams]="paramsNuit()" routerLinkActive="actif" [routerLinkActiveOptions]="onglet"
          ariaCurrentWhenActive="page" i18n="@@entete.meubles">Meublés</a>
        <a routerLink="/recherche" [queryParams]="paramsMois()" routerLinkActive="actif" [routerLinkActiveOptions]="onglet"
          ariaCurrentWhenActive="page" i18n="@@entete.logements">Logements</a>
        <a routerLink="/favoris" routerLinkActive="actif" ariaCurrentWhenActive="page" i18n="@@entete.favoris">Favoris</a>
      </div>
      <div class="droite">
        <a class="publier" routerLink="/publier" i18n="@@entete.publier">Publier une annonce</a>
        @if (utilisateur(); as u) {
          <a class="moi" routerLink="/compte">
            <bn-icone nom="i-user" />
            @if (u.first_name) {
              {{ u.first_name }}
            } @else {
              <span i18n="@@compte.titre">Mon compte</span>
            }
          </a>
        } @else {
          <a routerLink="/connexion" i18n="@@entete.connexion">Se connecter</a>
        }
        <a class="langue" [href]="lienLangue()" [attr.lang]="langue.code" [attr.hreflang]="langue.code"
          [attr.aria-label]="langue.sigle + ', ' + langue.nom">{{ langue.sigle }}</a>
      </div>
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
    .en-tete {
      display: flex;
      align-items: center;
      gap: 28px;
      padding: 16px 40px;
      background: #fff;
      border-bottom: 1px solid var(--line);
    }
    .liens {
      display: flex;
      gap: 4px;
    }
    .liens a {
      font-size: 15px;
      font-weight: 600;
      color: var(--slate);
      padding: 8px 14px;
      border-radius: var(--r-pilule);
    }
    .liens a:hover {
      color: var(--ink);
      background: var(--bg);
    }
    .liens a.actif {
      color: var(--green-deep);
      background: var(--green-soft);
    }
    .droite {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 18px;
      font-size: 15px;
      font-weight: 600;
    }
    .publier {
      border: 1.5px solid var(--ink);
      padding: 9px 16px;
      border-radius: 12px;
    }
    .publier:hover {
      background: var(--ink);
      color: #fff;
    }
    .langue {
      color: var(--slate);
    }
    .moi {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .moi bn-icone {
      width: 18px;
      height: 18px;
    }
    .droite a:not(.publier):hover {
      color: var(--green);
    }
    @media (max-width: 899.98px) {
      :host {
        display: none;
      }
    }
  `,
})
export class EnTete {
  private readonly locale = inject(LOCALE_ID);
  private readonly url = urlCourante();

  /** Connecté : le prénom remplace « Se connecter » et mène au compte. */
  protected readonly utilisateur = inject(SessionService).utilisateur;

  protected readonly onglet = ONGLET;
  private readonly villeChoisie = inject(VilleChoisie);
  /** La ville retenue dans les liens du menu (rien pour Yaoundé). */
  protected readonly paramsNuit = computed(() => ({ ...paramsVille(this.villeChoisie.slug()), periode: 'nuit' }));
  protected readonly paramsMois = computed(() => ({ ...paramsVille(this.villeChoisie.slug()), periode: 'mois' }));
  protected readonly langue = estAnglais(this.locale)
    ? { code: 'fr', sigle: 'FR', nom: 'Français' }
    : { code: 'en', sigle: 'EN', nom: 'English' };
  protected readonly lienLangue = computed(() => urlAutreLangue(this.url(), this.locale));
}
