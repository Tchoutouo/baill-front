/**
 * Compare les identifiants de deux fichiers de traduction.
 * manquants : dans la source, absents de la cible ; perimes : dans la cible, absents de la source. Listes triées.
 */
export function comparerTraductions(source, cible) {
  const manquants = Object.keys(source).filter((id) => !Object.hasOwn(cible, id)).sort();
  const perimes = Object.keys(cible).filter((id) => !Object.hasOwn(source, id)).sort();
  return { manquants, perimes };
}
