import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { ErreurApi, erreurDepuis, estIndisponible, estIntrouvable } from './erreurs';

function reponse(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error, url: 'http://api.test/api/v1/x' });
}

describe('erreurDepuis', () => {
  it('lit le code, le message et les données', () => {
    const e = erreurDepuis(reponse(422, { code: 'code_invalide', message: 'Code faux', attempts_left: 4 }));
    expect(e).toBeInstanceOf(ErreurApi);
    expect(e.statut).toBe(422);
    expect(e.code).toBe('code_invalide');
    expect(e.message).toBe('Code faux');
    expect(e.donnees['attempts_left']).toBe(4);
  });

  it('lit les erreurs de validation champ par champ', () => {
    const e = erreurDepuis(reponse(422, { message: 'Le numéro est invalide.', errors: { phone: ['Numéro invalide'] } }));
    expect(e.code).toBeNull();
    expect(e.champs['phone'][0]).toBe('Numéro invalide');
  });

  it('lit retry_after', () => {
    const e = erreurDepuis(reponse(429, { code: 'trop_de_demandes', message: 'Trop de demandes', retry_after: 30 }));
    expect(e.retryAfter).toBe(30);
  });

  it('statut 0 : le réseau', () => {
    const e = erreurDepuis(new HttpErrorResponse({ status: 0 }));
    expect(e.code).toBe('reseau');
    expect(estIndisponible(e)).toBe(true);
  });

  it('TimeoutError : le délai', () => {
    const e = erreurDepuis(new TimeoutError());
    expect(e.statut).toBe(0);
    expect(e.code).toBe('delai');
    expect(estIndisponible(e)).toBe(true);
  });

  it('404 : introuvable, pas indisponible', () => {
    const e = erreurDepuis(reponse(404, { code: 'introuvable' }));
    expect(estIntrouvable(e)).toBe(true);
    expect(estIndisponible(e)).toBe(false);
  });

  it('500 sans corps JSON : indisponible', () => {
    const e = erreurDepuis(reponse(502, '<html>Bad Gateway</html>'));
    expect(e.code).toBeNull();
    expect(estIndisponible(e)).toBe(true);
  });

  it('une ErreurApi passe telle quelle', () => {
    const premiere = erreurDepuis(reponse(409, { code: 'action_impossible' }));
    expect(erreurDepuis(premiere)).toBe(premiere);
  });
});
