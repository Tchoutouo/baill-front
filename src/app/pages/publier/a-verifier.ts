import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SourceChamp } from '../../api/modeles';
import { Icone } from '../../ui/icone/icone';

/** L'étiquette d'un champ rempli par l'aide : une icône et un texte, jamais une couleur seule (conception 5.6). */
@Component({
  selector: 'bn-a-verifier',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<bn-icone nom="i-eye" aria-hidden="true" /><span i18n="@@publier.aVerifier">À vérifier</span
    ><span class="visuellement-cache">, {{ detail() }}</span>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-left: 8px;
      padding: 1px 8px;
      border-radius: var(--r-pilule);
      background: #fdf3cf;
      box-shadow: inset 0 0 0 1px #e9c64a;
      color: var(--ink);
      font-size: 12px;
      font-weight: 700;
      line-height: 1.5;
      vertical-align: middle;
      white-space: nowrap;
    }
    bn-icone {
      width: 13px;
      height: 13px;
    }
  `,
})
export class AVerifier {
  readonly source = input.required<SourceChamp>();

  protected readonly detail = computed(() => {
    switch (this.source()) {
      case 'dit':
        return $localize`:@@publier.aVerifierDit:lu dans votre message`;
      case 'vu':
        return $localize`:@@publier.aVerifierVu:vu sur les photos`;
      default:
        return $localize`:@@publier.aVerifierPropose:proposé par l'aide`;
    }
  });
}
