import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cadreMiniCarte } from '../../regles/carte';
import { FondYaounde } from './fond-yaounde';

/** Le quartier d'une annonce sur une bande de la carte de Yaoundé (la fiche, tâche 11). */
@Component({
  selector: 'bn-mini-carte',
  imports: [FondYaounde],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg role="img" [attr.aria-label]="libelle()" [attr.viewBox]="cadre()">
      <g bnFondYaounde></g>
      <circle [attr.cx]="x()" [attr.cy]="y() - 12" r="30" />
      <text class="nom" [attr.x]="x()" [attr.y]="y()">{{ nom() }}</text>
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 300 / 92;
      border-radius: var(--r-carte);
      background: #eaf1ea;
    }
    circle {
      fill: rgba(23, 114, 69, 0.16);
      stroke: var(--green);
      stroke-width: 1.5;
    }
    .nom {
      fill: var(--ink);
      font: 700 12px var(--f-ui);
      text-anchor: middle;
    }
  `,
})
export class MiniCarte {
  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly nom = input.required<string>();

  protected readonly cadre = computed(() => cadreMiniCarte(this.x(), this.y()));
  protected readonly libelle = computed(() => $localize`:@@miniCarte.nom:${this.nom()}:nom: sur la carte de Yaoundé`);
}
