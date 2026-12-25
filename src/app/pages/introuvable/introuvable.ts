import { ChangeDetectionStrategy, Component, inject, RESPONSE_INIT } from '@angular/core';
import { RouterLink } from '@angular/router';

/** La page des adresses inconnues : statut 404 quand elle est rendue par le serveur. */
@Component({
  selector: 'bn-introuvable',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="introuvable">
      <h1 i18n="@@introuvable.titre">Cette page n'existe pas</h1>
      <p i18n="@@introuvable.texte">Le lien est peut-être ancien, ou l'annonce n'est plus en ligne.</p>
      <p class="liens">
        <a routerLink="/" i18n="@@introuvable.accueil">Revenir à l'accueil</a>
        <a routerLink="/recherche" i18n="@@introuvable.annonces">Voir les annonces</a>
      </p>
    </section>
  `,
  styles: `
    .introuvable {
      max-width: 40rem;
      margin: 0 auto;
      padding: 3rem 1.25rem;
    }
    .liens {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem 1.5rem;
    }
  `,
})
export class Introuvable {
  constructor() {
    const reponse = inject(RESPONSE_INIT, { optional: true });
    if (reponse) {
      reponse.status = 404;
    }
  }
}
