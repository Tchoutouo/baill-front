import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { AuthApi } from './auth.api';

const BASE = 'http://api.test/api/v1';

function monter() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE, useValue: BASE }] });
  return { api: TestBed.inject(AuthApi), ctrl: TestBed.inject(HttpTestingController) };
}

describe('AuthApi', () => {
  it('inscrire : POST auth/inscription', () => {
    const { api, ctrl } = monter();
    const corps = { first_name: 'Awa', last_name: 'Ngono', identifiant: 'awa@exemple.cm', password: 'mot-de-passe-1', locale: 'fr' };
    api.inscrire(corps).subscribe();
    const r = ctrl.expectOne(`${BASE}/auth/inscription`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual(corps);
  });

  it('connecter : POST auth/connexion', () => {
    const { api, ctrl } = monter();
    api.connecter('+237699123456', 'mot-de-passe-1').subscribe();
    const r = ctrl.expectOne(`${BASE}/auth/connexion`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ identifiant: '+237699123456', password: 'mot-de-passe-1' });
  });

  it('google : POST auth/google', () => {
    const { api, ctrl } = monter();
    api.google('jeton-google', 'en').subscribe();
    const r = ctrl.expectOne(`${BASE}/auth/google`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ credential: 'jeton-google', locale: 'en' });
  });

  it('oublie : POST auth/mot-de-passe/oublie', () => {
    const { api, ctrl } = monter();
    api.oublie('awa@exemple.cm', 'fr').subscribe();
    const r = ctrl.expectOne(`${BASE}/auth/mot-de-passe/oublie`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ identifiant: 'awa@exemple.cm', locale: 'fr' });
  });

  it('nouveauMotDePasse : POST auth/mot-de-passe/nouveau', () => {
    const { api, ctrl } = monter();
    api.nouveauMotDePasse({ identifiant: '+237699123456', code: '123456', password: 'mot-de-passe-1' }).subscribe();
    const r = ctrl.expectOne(`${BASE}/auth/mot-de-passe/nouveau`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ identifiant: '+237699123456', code: '123456', password: 'mot-de-passe-1' });
  });

  it("confirmerEmail : POST email/{id}/{hash}, l'expiration et la signature dans l'adresse", () => {
    const { api, ctrl } = monter();
    api.confirmerEmail('7', 'abc', '1767000000', 'f0e1').subscribe();
    const r = ctrl.expectOne((req) => req.url === `${BASE}/email/7/abc`);
    expect(r.request.method).toBe('POST');
    expect(r.request.urlWithParams).toBe(`${BASE}/email/7/abc?expires=1767000000&signature=f0e1`);
  });

  it('renvoyerEmail : POST moi/email/renvoyer', () => {
    const { api, ctrl } = monter();
    api.renvoyerEmail().subscribe();
    const r = ctrl.expectOne(`${BASE}/moi/email/renvoyer`);
    expect(r.request.method).toBe('POST');
  });
});
