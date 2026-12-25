import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Une icône du sprite. L'hôte fait 1em de côté : un parent la dimensionne en stylant l'élément bn-icone
 * (largeur, hauteur, couleur, stroke-width), puisque les styles des composants ne traversent pas.
 */
@Component({
  selector: 'bn-icone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg class="i" aria-hidden="true" focusable="false"><use [attr.href]="'#' + nom()" /></svg>`,
  styles: `
    :host {
      display: inline-flex;
      width: 1em;
      height: 1em;
      flex: none;
      stroke-width: 2;
    }
    .i {
      width: 100%;
      height: 100%;
      stroke: currentColor;
      fill: var(--icone-remplissage, none);
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Icone {
  readonly nom = input.required<string>();
}
