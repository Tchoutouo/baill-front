import { erreurDepuis, estIndisponible } from '../api/erreurs';

/** Les secondes de Retry-After quand l'API limitée n'en donne pas. */
const ATTENTE_PAR_DEFAUT = 60;

/**
 * Sur le serveur, une API arrêtée, trop lente ou qui limite les demandes (429) donne un 503 : jamais un 200, qui ferait
 * garder la page d'erreur par les moteurs, ni un 404 pour une page qui existe. Après un 429, Retry-After dit quand
 * revenir. Sans réponse à remplir (dans le navigateur), rien à faire.
 */
export function signalerPanne(reponse: ResponseInit | null, e: unknown): void {
  if (!reponse) {
    return;
  }
  const erreur = erreurDepuis(e);
  if (erreur.statut === 429) {
    reponse.status = 503;
    const entetes = new Headers(reponse.headers);
    entetes.set('Retry-After', String(erreur.retryAfter ?? ATTENTE_PAR_DEFAUT));
    reponse.headers = entetes;
  } else if (estIndisponible(erreur)) {
    reponse.status = 503;
  }
}
