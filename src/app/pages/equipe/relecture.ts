import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EquipeApi } from '../../api/equipe.api';
import { AnnonceEquipe } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { Seo } from '../../commun/seo.service';
import { ilYA } from '../../regles/dates';
import { lieuAnnonce } from '../../regles/etiquettes';
import { Pagination } from '../../ui/pagination/pagination';
import { Photo } from '../../ui/photo/photo';
import { nomComplet } from './commun';

/** Le numéro de page de l'adresse ; tout le reste vaut la première. */
export function numeroPage(brut: string | undefined): number {
  const n = Number(brut);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/** La file de relecture, les plus anciennes d'abord (ordre de l'API) : annonces nouvelles et modifications mêlées. */
@Component({
  selector: 'bn-equipe-relecture',
  imports: [RouterLink, Pagination, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <section class="page">
      <h1 i18n="@@equipe.relecture">Relecture</h1>
      @if (liste.hasValue()) {
        @let r = liste.value();
        @if (r.data.length === 0) {
          <p class="vide" i18n="@@equipe.relecture.vide">Aucune annonce à relire.</p>
        } @else {
          <ul class="liste">
            @for (a of r.data; track a.reference) {
              <li>
                <a class="annonce carte" [routerLink]="['/equipe/annonces', a.reference]">
                  <bn-photo class="vignette" [photo]="a.photos[0] ?? null" alt="" sizes="64px" />
                  <span class="texte">
                    <span class="ttl"
                      >{{ a.title }}
                      @if (a.pending) {
                        &ngsp;<span class="pill wait" i18n="@@equipe.modifications">Modifications</span>
                      }
                    </span>
                    &ngsp;<span class="meta">{{ a.reference }}, {{ lieu(a) }}</span>
                    &ngsp;<span class="meta" i18n="@@equipe.relecture.envoyee">Envoyée {{ envoyee(a) }} par {{ bailleur(a) }}</span>
                  </span>
                </a>
                <!-- À côté de la carte, pas dedans : un lien ne va pas dans un lien. -->
                @if (a.quartier_status === 'propose' && a.quartier_propose) {
                  <a class="quartier-propose pill wait" routerLink="/equipe/quartiers" i18n="@@equipe.relecture.quartierPropose"
                    >Quartier proposé&nbsp;: {{ a.quartier_propose }}</a
                  >
                }
              </li>
            }
          </ul>
          <bn-pagination [page]="numero()" [derniere]="r.meta.last_page" />
        }
      } @else if (liste.status() === 'error') {
        <div class="alerte" role="alert">
          <p i18n="@@equipe.relecture.erreur">La file de relecture n'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" class="bouton" (click)="liste.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@equipe.chargement">Chargement…</p>
      }
    </section>
  `,
  styles: `
    .annonce {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--ink);
      text-decoration: none;
    }
    .annonce:hover {
      border-color: var(--green);
    }
    .vignette {
      flex: none;
      width: 64px;
      height: 64px;
      overflow: hidden;
      border-radius: 12px;
    }
    .texte {
      display: grid;
      gap: 2px;
      min-width: 0;
    }
    .ttl {
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    .alerte p {
      margin: 0 0 10px;
    }
    .quartier-propose {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      margin: 6px 0 0 76px;
      color: inherit;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
})
export class Relecture {
  readonly page = input<string>();

  private readonly api = inject(EquipeApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly locale = inject(LOCALE_ID);

  protected readonly numero = computed(() => numeroPage(this.page()));
  protected readonly liste = rxResource({ params: () => this.numero(), stream: ({ params }) => this.api.relecture(params) });

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@equipe.relecture:Relecture`, chemin: '/equipe/relecture', indexer: false });
  }

  protected lieu(a: AnnonceEquipe): string {
    return lieuAnnonce(a, this.referentiel);
  }

  /** Depuis la proposition pour des modifications, depuis l'envoi pour une annonce nouvelle. */
  protected envoyee(a: AnnonceEquipe): string {
    const quand = a.pending?.since ?? a.submitted_at;
    return quand ? ilYA(quand, new Date(), this.locale) : '';
  }

  protected bailleur(a: AnnonceEquipe): string {
    return nomComplet(a.owner);
  }
}
