import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { Carte, Periode } from '../../api/modeles';
import { FavorisService } from '../../commun/favoris.service';
import { Seo } from '../../commun/seo.service';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { paramsVille } from '../../regles/filtres-url';
import { CarteAnnonce } from '../../ui/carte-annonce/carte-annonce';

/**
 * « Mes favoris » : les annonces gardées sur le téléphone, relues une fois à l'ouverture de la page.
 * Celles qui ne sont plus en ligne quittent la liste ; si l'API ne répond pas, la liste n'est pas touchée.
 */
@Component({
  selector: 'bn-favoris',
  imports: [RouterLink, CarteAnnonce],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="favoris">
      <h1 i18n="@@favoris.titre">Mes favoris</h1>
      @if (retirees() > 0) {
        <p class="retires" role="status" i18n="@@favoris.retirees">{retirees(), plural, =1 {1 annonce n'est plus en ligne&nbsp;: elle a été retirée de vos favoris.} other {{{ retirees() }} annonces ne sont plus en ligne&nbsp;: elles ont été retirées de vos favoris.}}</p>
      }
      @if (aucune()) {
        <div class="aucune">
          <p class="titre-vide" i18n="@@favoris.vide">Vous n'avez pas encore de favori.</p>
          <p i18n="@@favoris.astuce">Touchez le cœur d'une annonce pour la retrouver ici.</p>
          <a class="voir" routerLink="/recherche" [queryParams]="lienAnnonces()" i18n="@@introuvable.annonces">Voir les annonces</a>
        </div>
      } @else if (annonces.status() === 'error') {
        <div class="panne" role="alert">
          <p i18n="@@favoris.panne">Vos favoris ne peuvent pas s'afficher sans connexion.</p>
          <button type="button" (click)="annonces.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else if (annonces.hasValue()) {
        <ul class="cartes">
          @for (a of annonces.value(); track a.reference) {
            <li><bn-carte-annonce [annonce]="a" [periode]="periodeDe(a)" [avecVille]="true" /></li>
          }
        </ul>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@favoris.chargement">Chargement de vos favoris…</p>
      }
    </section>
  `,
  styles: `
    .favoris {
      max-width: 1120px;
      margin: 0 auto;
      padding: 18px 16px 40px;
    }
    h1 {
      margin: 4px 0 16px;
      font-family: var(--f-display);
      font-size: 26px;
      font-weight: 800;
    }
    .cartes {
      display: grid;
      gap: 20px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .retires {
      margin: 0 0 16px;
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--green-soft);
      color: var(--green-deep);
      font-size: 14.5px;
    }
    .titre-vide {
      margin: 10px 0 8px;
      font-family: var(--f-display);
      font-size: 20px;
      font-weight: 700;
    }
    .aucune p {
      margin: 0 0 10px;
    }
    .voir {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      margin-top: 6px;
      padding: 0 20px;
      border-radius: 12px;
      background: var(--green);
      color: #fff;
      font-weight: 700;
      text-decoration: none;
    }
    .panne {
      padding: 20px;
      border: 1px solid var(--line);
      border-radius: var(--r-carte);
      background: #fff;
    }
    .panne p {
      margin: 0 0 14px;
    }
    .panne button {
      min-height: 44px;
      padding: 0 20px;
      border: 0;
      border-radius: 12px;
      background: var(--green);
      color: #fff;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .voir:focus-visible,
    .panne button:focus-visible {
      outline: 3px solid var(--green);
      outline-offset: 2px;
    }
    .etat {
      color: var(--slate);
      font-size: 14px;
    }
    @media (min-width: 640px) {
      .cartes {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (min-width: 900px) {
      .favoris {
        padding: 28px 32px 56px;
      }
      h1 {
        font-size: 32px;
      }
      .cartes {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 24px 20px;
      }
    }
  `,
})
export class Favoris {
  private readonly api = inject(AnnoncesApi);
  protected readonly favoris = inject(FavorisService);
  private readonly villeChoisie = inject(VilleChoisie);

  /** « Voir les annonces » : celles de la ville retenue. */
  protected readonly lienAnnonces = computed(() => paramsVille(this.villeChoisie.slug()));

  /** Le nombre d'annonces retirées de la liste à la dernière lecture. */
  protected readonly retirees = signal(0);

  /** Les favoris à l'ouverture de la page. */
  private readonly auDepart = this.favoris.refs();

  /** Lu une fois (et à « Réessayer ») : retirer un cœur sur la page ne relance pas l'appel. Sans favori, aucun appel. */
  protected readonly annonces = rxResource({
    params: () => (this.auDepart.length > 0 ? true : undefined),
    stream: () =>
      this.api
        .lot(this.favoris.refs())
        .pipe(tap((cartes) => this.retirees.set(this.favoris.synchroniser(cartes.map((c) => c.reference))))),
  });

  /**
   * Rien à montrer : aucun favori à l'ouverture, ou plus aucun en ligne. Un cœur retiré sur la page laisse sa carte
   * (cœur vide) jusqu'à la prochaine visite : on peut le remettre, et le focus ne se perd pas.
   */
  protected readonly aucune = computed(() => this.auDepart.length === 0 || (this.annonces.hasValue() && this.annonces.value().length === 0));

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@favoris.titre:Mes favoris`, chemin: '/favoris', indexer: false });
  }

  protected periodeDe(a: Carte): Periode {
    return a.price_month !== null ? 'mois' : 'nuit';
  }
}
