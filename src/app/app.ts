import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionService } from './commun/session.service';
import { urlCourante } from './commun/url-courante';
import { avecSaBarre, BarreMobile } from './ui/barre-mobile/barre-mobile';
import { EnTete } from './ui/en-tete/en-tete';
import { HorsLigne } from './ui/hors-ligne/hors-ligne';
import { Messages } from './ui/messages/messages';
import { Pied } from './ui/pied/pied';
import { Sprite } from './ui/sprite/sprite';

@Component({
  selector: 'bn-app',
  imports: [RouterOutlet, Sprite, HorsLigne, EnTete, Pied, BarreMobile, Messages],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '[class.sans-barre]': 'sansBarre()' },
})
export class App {
  private readonly contenu = viewChild.required<ElementRef<HTMLElement>>('contenu');
  private readonly url = urlCourante();
  /** Pendant la publication ou la modification, la barre des onglets laisse la place à celle de la page, qui suit le défilement. */
  protected readonly sansBarre = computed(() => avecSaBarre(this.url()));

  constructor() {
    // Après le premier affichage : la page s'affiche sans attendre l'API, puis l'en-tête montre qui est connecté.
    const session = inject(SessionService);
    afterNextRender(() => void session.verifierSession());
  }

  /** Avec <base href>, « #contenu » mènerait à l'accueil : le lien donne le focus lui-même. */
  protected allerAuContenu(evenement: Event): void {
    evenement.preventDefault();
    this.contenu().nativeElement.focus();
  }
}
