import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { SessionService } from '../../commun/session.service';
import { urlCourante } from '../../commun/url-courante';
import { ComptesEquipe } from './comptes-equipe';

type Onglet = 'tableau' | 'relecture' | 'signalements' | 'quartiers' | 'utilisateurs' | 'membres';

/**
 * Le défilement de la barre d'onglets qui montre l'onglet ouvert, au plus près (12 px de marge au bord),
 * ou null s'il est déjà en vue. Positions en pixels, comptées depuis le début de la barre.
 */
export function defilementPourOnglet(
  onglet: { gauche: number; largeur: number },
  barre: { defilement: number; largeur: number },
): number | null {
  const marge = 12;
  if (onglet.gauche - marge < barre.defilement) {
    return Math.max(0, onglet.gauche - marge);
  }
  if (onglet.gauche + onglet.largeur + marge > barre.defilement + barre.largeur) {
    return onglet.gauche + onglet.largeur + marge - barre.largeur;
  }
  return null;
}

/**
 * L'espace équipe : les onglets « Tableau », « Relecture », « Signalements », « Quartiers » (avec le nombre de
 * propositions en attente), « Utilisateurs » et, pour le super admin, « Équipe », au-dessus de la page ouverte. L'onglet de la page est marqué ; une annonce ouverte depuis la relecture
 * garde l'onglet « Relecture », comme section.
 */
@Component({
  selector: 'bn-equipe',
  imports: [RouterLink, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav #onglets class="onglets" aria-label="Espace équipe" i18n-aria-label="@@equipe.navigation">
      <a routerLink="/equipe" [class.on]="onglet() === 'tableau'" [attr.aria-current]="marque('tableau')" i18n="@@equipe.tableau">Tableau</a>
      <a routerLink="/equipe/relecture" [class.on]="onglet() === 'relecture'" [attr.aria-current]="marque('relecture')" i18n="@@equipe.relecture"
        >Relecture</a
      >
      <a
        routerLink="/equipe/signalements"
        [class.on]="onglet() === 'signalements'"
        [attr.aria-current]="marque('signalements')"
        i18n="@@equipe.signalements"
        >Signalements</a
      >
      <a routerLink="/equipe/quartiers" [class.on]="onglet() === 'quartiers'" [attr.aria-current]="marque('quartiers')"
        ><span i18n="@@equipe.quartiers">Quartiers</span>
        @if (comptes.quartiersProposes() > 0) {
          &ngsp;<span class="nombre">{{ comptes.quartiersProposes() }}</span
          >&ngsp;<span class="visuellement-cache" i18n="@@equipe.quartiers.enAttente">en attente</span>
        }
      </a>
      <a
        routerLink="/equipe/utilisateurs"
        [class.on]="onglet() === 'utilisateurs'"
        [attr.aria-current]="marque('utilisateurs')"
        i18n="@@equipe.utilisateurs"
        >Utilisateurs</a
      >
      @if (session.estSuperAdmin()) {
        <a routerLink="/equipe/membres" [class.on]="onglet() === 'membres'" [attr.aria-current]="marque('membres')" i18n="@@equipe.membres">Équipe</a>
      }
    </nav>
    <router-outlet />
  `,
  styles: `
    :host {
      display: block;
      min-height: 70vh;
      background: var(--bg);
    }
    /* Sur téléphone, les onglets défilent ; une ombre au bord dit qu'il y en a d'autres, l'onglet ouvert reste en vue. */
    .onglets {
      position: relative;
      display: flex;
      gap: 4px;
      max-width: 1040px;
      margin: 0 auto;
      padding: 10px 12px 0;
      overflow-x: auto;
      border-bottom: 1px solid var(--line);
      scrollbar-width: none;
      background:
        linear-gradient(to right, var(--bg) 40%, transparent) left / 28px 100% no-repeat local,
        linear-gradient(to left, var(--bg) 40%, transparent) right / 28px 100% no-repeat local,
        radial-gradient(farthest-side at 0 50%, rgb(20 42 30 / 0.2), rgb(20 42 30 / 0)) left / 10px 100% no-repeat scroll,
        radial-gradient(farthest-side at 100% 50%, rgb(20 42 30 / 0.2), rgb(20 42 30 / 0)) right / 10px 100% no-repeat scroll;
    }
    .onglets::-webkit-scrollbar {
      display: none;
    }
    a {
      flex: none;
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 12px;
      border-bottom: 3px solid transparent;
      color: var(--slate);
      font-size: 15px;
      font-weight: 700;
      text-decoration: none;
    }
    a:hover {
      color: var(--ink);
    }
    a.on {
      border-bottom-color: var(--green);
      color: var(--ink);
    }
    a:focus-visible {
      outline: 3px solid var(--green);
      outline-offset: -3px;
    }
    .nombre {
      display: inline-grid;
      place-items: center;
      min-width: 20px;
      height: 20px;
      margin-left: 6px;
      padding: 0 6px;
      border-radius: 10px;
      background: var(--green);
      color: #fff;
      font-size: 12px;
      line-height: 1;
    }
    @media (min-width: 900px) {
      .onglets {
        padding: 14px 28px 0;
      }
    }
  `,
})
export class Coquille {
  protected readonly session = inject(SessionService);
  protected readonly comptes = inject(ComptesEquipe);
  private readonly url = urlCourante();
  private readonly barre = viewChild.required<ElementRef<HTMLElement>>('onglets');

  protected readonly onglet = computed<Onglet | null>(() => {
    const chemin = this.url().split(/[?#]/)[0].replace(/\/+$/, '');
    if (chemin === '/equipe') {
      return 'tableau';
    }
    if (chemin.startsWith('/equipe/annonces/')) {
      return 'relecture';
    }
    const page = chemin.split('/')[2];
    return page === 'relecture' || page === 'signalements' || page === 'quartiers' || page === 'utilisateurs' || page === 'membres'
      ? page
      : null;
  });

  constructor() {
    // L'onglet de la page ouverte reste en vue quand les onglets défilent (téléphone).
    afterRenderEffect(() => {
      this.onglet();
      const barre = this.barre().nativeElement;
      const lien = barre.querySelector<HTMLElement>('a.on');
      if (!lien) {
        return;
      }
      const defilement = defilementPourOnglet(
        { gauche: lien.offsetLeft, largeur: lien.offsetWidth },
        { defilement: barre.scrollLeft, largeur: barre.clientWidth },
      );
      if (defilement !== null) {
        barre.scrollLeft = defilement;
      }
    });
  }

  /** « page » sur le lien de la page ouverte ; « true » sur « Relecture » pendant qu'une annonce est ouverte. */
  protected marque(o: Onglet): 'page' | 'true' | null {
    if (this.onglet() !== o) {
      return null;
    }
    return this.url().startsWith('/equipe/annonces/') ? 'true' : 'page';
  }
}
