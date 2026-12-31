import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Stockage } from '../api/stockage';
import { FORME_SLUG, VILLE_PAR_DEFAUT } from '../regles/villes';

const CLE = 'bn.ville';

/**
 * La ville du visiteur, gardée sur le téléphone (bn.ville), comme les favoris. Sur le serveur, c'est Yaoundé :
 * le stockage du téléphone n'y est pas.
 */
@Injectable({ providedIn: 'root' })
export class VilleChoisie {
  private readonly stockage = inject(Stockage);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly choisie = signal(this.relire());

  readonly slug = this.choisie.asReadonly();

  /** Retient la ville ; une valeur qui n'a pas la forme d'un slug ne change rien. */
  choisir(slug: string): void {
    if (!FORME_SLUG.test(slug)) {
      return;
    }
    this.choisie.set(slug);
    this.stockage.ecrire(CLE, slug);
  }

  private relire(): string {
    if (!this.navigateur) {
      return VILLE_PAR_DEFAUT;
    }
    const gardee = this.stockage.lire<unknown>(CLE, null);
    return typeof gardee === 'string' && FORME_SLUG.test(gardee) ? gardee : VILLE_PAR_DEFAUT;
  }
}
