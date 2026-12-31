import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { EquipeApi } from '../../api/equipe.api';

/**
 * Les nombres du menu de l'équipe (conception 5.10) : les quartiers proposés en attente, lus dans le tableau. Fourni
 * par les routes de l'équipe ; une page qui traite une proposition appelle `recharger()`.
 */
@Injectable()
export class ComptesEquipe {
  private readonly api = inject(EquipeApi);
  private readonly tableau = rxResource({ stream: () => this.api.tableau() });

  /** 0 tant que le tableau n'est pas venu, ou s'il n'a pas pu venir : le menu n'affiche alors rien. */
  readonly quartiersProposes = computed(() => (this.tableau.hasValue() ? this.tableau.value().quartiers_proposes : 0));

  recharger(): void {
    this.tableau.reload();
  }
}
