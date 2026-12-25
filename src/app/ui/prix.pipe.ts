import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { prix } from '../regles/prix';

/** `{{ annonce.price | bnPrix }}` : le prix dans la langue de l'app. */
@Pipe({ name: 'bnPrix' })
export class PrixPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(valeur: number): string {
    return prix(valeur, this.locale);
  }
}
