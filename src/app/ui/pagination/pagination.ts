import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** « Précédente », « Page 2 sur 5 », « Suivante » : des liens vers la même adresse, seule la page change. Rien sous 2 pages. */
@Component({
  selector: 'bn-pagination',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (derniere() > 1) {
      <nav aria-label="Pages" i18n-aria-label="@@pagination.nom">
        @if (precedente(); as p) {
          <a class="precedente" [routerLink]="[]" [queryParams]="{ page: p > 1 ? p : null }" queryParamsHandling="merge" i18n="@@pagination.precedente"
            >Précédente</a
          >
        }
        <span class="position" i18n="@@pagination.position">Page {{ page() }} sur {{ derniere() }}</span>
        @if (page() < derniere()) {
          <a class="suivante" [routerLink]="[]" [queryParams]="{ page: page() + 1 }" queryParamsHandling="merge" i18n="@@pagination.suivante"
            >Suivante</a
          >
        }
      </nav>
    }
  `,
  styles: `
    nav {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px 18px;
      padding: 24px 0 8px;
      font-size: 15px;
    }
    .position {
      color: var(--slate);
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 18px;
      border: 1px solid var(--line);
      border-radius: var(--r-pilule);
      background: #fff;
      color: var(--ink);
      font-weight: 700;
      text-decoration: none;
    }
    a:hover {
      border-color: var(--ink);
    }
    a:focus-visible {
      outline: 3px solid var(--green);
      outline-offset: 2px;
    }
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly derniere = input.required<number>();

  /** La page d'avant ; depuis une page au-delà de la fin (adresse bricolée), la dernière. Null en page 1. */
  protected readonly precedente = computed(() => (this.page() > 1 ? Math.min(this.page() - 1, this.derniere()) : null));
}
