import { ChangeDetectionStrategy, Component, computed, inject, RESPONSE_INIT } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Seo } from '../../commun/seo.service';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { paramsVille } from '../../regles/filtres-url';

/** La page des adresses inconnues : statut 404 quand elle est rendue par le serveur, jamais indexée. */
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
        <a routerLink="/recherche" [queryParams]="paramsAnnonces()" i18n="@@introuvable.annonces">Voir les annonces</a>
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
  private readonly villeChoisie = inject(VilleChoisie);
  protected readonly paramsAnnonces = computed(() => paramsVille(this.villeChoisie.slug()));

  constructor() {
    const reponse = inject(RESPONSE_INIT, { optional: true });
    if (reponse) {
      reponse.status = 404;
    }
    inject(Seo).definir({ titre: $localize`:@@introuvable.seo:Page introuvable`, chemin: inject(Router).url, indexer: false });
  }
}
