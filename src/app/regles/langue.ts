/** Vrai pour l'app anglaise (LOCALE_ID « en » ou « en-… »). */
export function estAnglais(locale: string): boolean {
  return locale.toLowerCase().startsWith('en');
}

/**
 * La même page dans l'autre langue. Le français est à la racine, l'anglais sous /en : l'adresse du routeur
 * (sans /en dans l'app anglaise) suffit des deux côtés.
 */
export function urlAutreLangue(chemin: string, locale: string): string {
  return estAnglais(locale) ? chemin : `/en${chemin}`;
}
