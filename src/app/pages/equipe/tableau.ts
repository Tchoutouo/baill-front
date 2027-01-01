import { formatNumber } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, LOCALE_ID } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EquipeApi } from '../../api/equipe.api';
import { Seo } from '../../commun/seo.service';

/**
 * Le tableau de l'équipe : annonces en ligne, file de relecture, signalements ouverts, contacts de la semaine,
 * quartiers proposés par les bailleurs.
 */
@Component({
  selector: 'bn-equipe-tableau',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <section class="page">
      <h1 i18n="@@equipe.tableau">Tableau</h1>
      @if (tableau.hasValue()) {
        @let t = tableau.value();
        <div class="chiffres">
          <div class="chiffre carte">
            <b>{{ nombre(t.en_ligne) }}</b>&ngsp;<span i18n="@@equipe.tableau.enLigne">Annonces en ligne</span>
          </div>
          <a class="chiffre carte" routerLink="/equipe/relecture">
            <b>{{ nombre(t.en_attente) }}</b>&ngsp;<span i18n="@@mesAnnonces.enAttente">En attente de relecture</span>
          </a>
          <a class="chiffre carte" routerLink="/equipe/signalements">
            <b>{{ nombre(t.signalements_ouverts) }}</b>&ngsp;<span i18n="@@equipe.tableau.signalements">Signalements ouverts</span>
          </a>
          <div class="chiffre carte">
            <b>{{ nombre(t.contacts_semaine) }}</b>&ngsp;<span i18n="@@equipe.tableau.contacts">Contacts cette semaine</span>
          </div>
          <a class="chiffre carte" routerLink="/equipe/quartiers">
            <b>{{ nombre(t.quartiers_proposes) }}</b>&ngsp;<span i18n="@@equipe.quartiers.titre">Quartiers proposés</span>
          </a>
        </div>
      } @else if (tableau.status() === 'error') {
        <div class="alerte" role="alert">
          <p i18n="@@equipe.tableau.erreur">Le tableau n'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" class="bouton" (click)="tableau.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@equipe.chargement">Chargement…</p>
      }
    </section>
  `,
  styles: `
    .chiffres {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .chiffre {
      display: flex;
      flex-direction: column;
      gap: 4px;
      color: var(--ink);
      text-decoration: none;
    }
    a.chiffre:hover {
      border-color: var(--green);
    }
    b {
      font-family: var(--f-display);
      font-size: 30px;
      line-height: 1;
    }
    span {
      color: var(--slate);
      font-size: 14px;
      font-weight: 600;
    }
    a.chiffre span {
      color: var(--green-deep);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .alerte p {
      margin: 0 0 10px;
    }
    @media (min-width: 900px) {
      .chiffres {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
    }
  `,
})
export class TableauEquipe {
  private readonly api = inject(EquipeApi);
  private readonly locale = inject(LOCALE_ID);
  protected readonly tableau = rxResource({ stream: () => this.api.tableau() });

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@equipe.tableau:Tableau`, chemin: '/equipe', indexer: false });
  }

  protected nombre(n: number): string {
    return formatNumber(n, this.locale);
  }
}
