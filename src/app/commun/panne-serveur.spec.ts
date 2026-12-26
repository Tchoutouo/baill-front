import { ErreurApi } from '../api/erreurs';
import { signalerPanne } from './panne-serveur';

describe('signalerPanne', () => {
  it('429 sans délai donné par l’API : 503 et Retry-After de 60 secondes, les autres en-têtes gardés', () => {
    const reponse: ResponseInit = { headers: new Headers({ 'Content-Type': 'text/html;charset=UTF-8' }) };
    signalerPanne(reponse, new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.'));
    const entetes = new Headers(reponse.headers);
    expect(reponse.status).toBe(503);
    expect(entetes.get('Retry-After')).toBe('60');
    expect(entetes.get('Content-Type')).toBe('text/html;charset=UTF-8');
  });

  it('API arrêtée ou en erreur : 503 sans Retry-After', () => {
    const reponse: ResponseInit = {};
    signalerPanne(reponse, new ErreurApi(0, 'delai', "L'API n'a pas répondu à temps."));
    expect(reponse.status).toBe(503);
    expect(new Headers(reponse.headers).has('Retry-After')).toBe(false);
  });

  it('une autre erreur (404, 422) ne change rien ; dans le navigateur, rien à faire', () => {
    const reponse: ResponseInit = {};
    signalerPanne(reponse, new ErreurApi(404, 'introuvable', 'Annonce introuvable.'));
    signalerPanne(reponse, new ErreurApi(422, null, 'Les données sont invalides.'));
    expect(reponse).toEqual({});
    expect(() => signalerPanne(null, new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.'))).not.toThrow();
  });
});
