import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { NumerosApi } from './numeros.api';

const BASE = 'http://api.test/api/v1';

function monter() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE, useValue: BASE }] });
  return { api: TestBed.inject(NumerosApi), ctrl: TestBed.inject(HttpTestingController) };
}

describe('NumerosApi', () => {
  it('demanderCode : POST numeros/code avec le numéro', () => {
    const { api, ctrl } = monter();
    let reponse: unknown;
    api.demanderCode('+237677001122').subscribe((r) => (reponse = r));
    const r = ctrl.expectOne(`${BASE}/numeros/code`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ phone: '+237677001122' });
    r.flush({ expires_in: 600, resend_in: 60 });
    expect(reponse).toEqual({ expires_in: 600, resend_in: 60 });
    ctrl.verify();
  });

  it('confirmer : POST numeros/confirmer avec le numéro et le code', () => {
    const { api, ctrl } = monter();
    api.confirmer('+237677001122', '123456').subscribe();
    const r = ctrl.expectOne(`${BASE}/numeros/confirmer`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ phone: '+237677001122', code: '123456' });
    ctrl.verify();
  });
});
