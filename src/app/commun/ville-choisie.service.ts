import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { ReferentielService } from '../api/referentiel.service';
import { Stockage } from '../api/stockage';
import { FORME_SLUG, VILLE_PAR_DEFAUT } from '../regles/villes';

const CLE = 'bn.ville';

/**
 * La ville du visiteur, gardée sur le téléphone (bn.ville), comme les favoris. Sur le serveur, c'est Yaoundé :
 * le stockage du téléphone n'y est pas. Une fois la liste des villes ouvertes venue, une ville qu'elle ne contient pas
 * (fermée depuis, ou mal écrite dans une adresse) vaut Yaoundé, et ne se retient pas.
 */
@Injectable({ providedIn: 'root' })
export class VilleChoisie {
  private readonly stockage = inject(Stockage);
  private readonly referentiel = inject(ReferentielService);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly choisie = signal(this.relire());

  readonly slug = computed(() => (this.inconnue(this.choisie()) ? VILLE_PAR_DEFAUT : this.choisie()));

  /** Retient la ville ; une valeur qui n'a pas la forme d'un slug, ou une ville que la liste ne connaît pas, ne change rien. */
  choisir(slug: string): void {
    if (!FORME_SLUG.test(slug) || this.inconnue(slug)) {
      return;
    }
    this.choisie.set(slug);
    this.stockage.ecrire(CLE, slug);
  }

  /** Faux tant que la liste n'est pas venue : on ne juge pas une ville sans elle. */
  private inconnue(slug: string): boolean {
    const villes = this.referentiel.villes();
    return villes.length > 0 && !villes.some((v) => v.slug === slug);
  }

  private relire(): string {
    if (!this.navigateur) {
      return VILLE_PAR_DEFAUT;
    }
    const gardee = this.stockage.lire<unknown>(CLE, null);
    return typeof gardee === 'string' && FORME_SLUG.test(gardee) ? gardee : VILLE_PAR_DEFAUT;
  }
}
