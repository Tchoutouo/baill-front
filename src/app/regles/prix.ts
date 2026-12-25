import { formatNumber } from '@angular/common';

/**
 * Un montant : « 25 000 FCFA » en français (espace fine entre les milliers), « 25,000 FCFA » en anglais,
 * espace insécable avant FCFA. Tout montant affiché passe par ici.
 */
export function prix(valeur: number, locale: string): string {
  return `${nombre(valeur, locale)}\u00a0FCFA`;
}

/** Le nombre seul, arrondi à l'unité, avec le séparateur de milliers de la langue. */
export function nombre(valeur: number, locale: string): string {
  return formatNumber(valeur, locale, '1.0-0');
}
