/**
 * Lance f quand le navigateur est libre, hors de la tâche en cours : pour le travail qui ne presse pas pendant
 * l'hydratation d'une page, où chaque tâche de plus de 50 ms bloque l'écran d'un téléphone d'entrée de gamme.
 * Sans requestIdleCallback (Safari), dans la tâche suivante.
 */
export function quandLibre(f: () => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => f(), { timeout: 2000 });
  } else {
    setTimeout(f);
  }
}
