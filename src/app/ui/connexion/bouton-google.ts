import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  LOCALE_ID,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { estAnglais } from '../../regles/langue';
import { GoogleIdentite, TexteGoogle } from './google';

/**
 * Le bouton de Google, dessiné par son script dans une petite fenêtre.
 * Rien n'est dessiné côté serveur ; tant que Google n'a pas répondu, le bouton ne prend pas de place.
 */
@Component({
  selector: 'bn-bouton-google',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<div #cible class="cible"></div>',
  styles: `
    :host {
      display: block;
    }
    :host(:not(.visible)) {
      height: 0;
      overflow: hidden;
    }
    .cible {
      display: flex;
      justify-content: center;
      min-height: 44px;
    }
  `,
  host: { '[class.visible]': 'visible()' },
})
export class BoutonGoogle {
  readonly texte = input<TexteGoogle>('continue_with');
  /** Le jeton d'identité remis par Google, à vérifier par l'API. */
  readonly jeton = output<string>();
  readonly visible = signal(false);

  private readonly google = inject(GoogleIdentite);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cible = viewChild.required<ElementRef<HTMLElement>>('cible');
  private readonly langue = estAnglais(inject(LOCALE_ID)) ? 'en' : 'fr';
  /** Le dernier affichage demandé : une réponse plus ancienne ne compte plus. */
  private demande = 0;

  constructor() {
    // Après le rendu, jamais côté serveur ; refait quand le texte change (connexion ou inscription).
    afterRenderEffect(() => {
      const texte = this.texte();
      untracked(() => void this.afficher(texte));
    });
  }

  private async afficher(texte: TexteGoogle): Promise<void> {
    const demande = ++this.demande;
    const cible = this.cible().nativeElement;
    cible.replaceChildren();
    const largeur = this.hote.nativeElement.clientWidth;
    const affiche = await this.google.afficherBouton(cible, { langue: this.langue, largeur, texte }, (jeton) => this.jeton.emit(jeton));
    if (demande === this.demande) {
      this.visible.set(affiche);
    }
  }
}
