import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID, REQUEST_CONTEXT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { ErreurApi } from './erreurs';
import { credentialsInterceptor, erreursInterceptor, serveurInterceptor } from './intercepteurs';

const BASE = 'http://api.test/api/v1';

function monter(plateforme: 'browser' | 'server', contexte?: unknown) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([erreursInterceptor, serveurInterceptor, credentialsInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE, useValue: BASE },
      { provide: PLATFORM_ID, useValue: plateforme },
      ...(contexte === undefined ? [] : [{ provide: REQUEST_CONTEXT, useValue: contexte }]),
    ],
  });
  return { http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController) };
}

describe('intercepteurs', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('GET public sans cookie', () => {
    const { http, ctrl } = monter('browser');
    http.get(`${BASE}/annonces`).subscribe();
    expect(ctrl.expectOne(`${BASE}/annonces`).request.withCredentials).toBe(false);
  });

  it('GET privés avec cookie', () => {
    const { http, ctrl } = monter('browser');
    for (const chemin of ['/moi', '/bailleur/annonces', '/equipe/tableau']) {
      http.get(`${BASE}${chemin}`).subscribe();
      expect(ctrl.expectOne(`${BASE}${chemin}`).request.withCredentials).toBe(true);
    }
  });

  it('GET public dont le nom commence comme un chemin privé : sans cookie', () => {
    const { http, ctrl } = monter('browser');
    http.get(`${BASE}/moisson`).subscribe();
    expect(ctrl.expectOne(`${BASE}/moisson`).request.withCredentials).toBe(false);
  });

  it('POST avec cookie', () => {
    const { http, ctrl } = monter('browser');
    http.post(`${BASE}/annonces/BN-1234/contact`, { channel: 'whatsapp' }).subscribe();
    expect(ctrl.expectOne(`${BASE}/annonces/BN-1234/contact`).request.withCredentials).toBe(true);
  });

  it('jamais vers un autre site', () => {
    const { http, ctrl } = monter('browser');
    http.post('https://ailleurs.test/x', {}).subscribe();
    expect(ctrl.expectOne('https://ailleurs.test/x').request.withCredentials).toBe(false);
  });

  it("jamais vers un site dont l'adresse prolonge celle de l'API", () => {
    const { http, ctrl } = monter('browser');
    http.post('http://api.test/api/v1.pirate.example/x', {}).subscribe();
    expect(ctrl.expectOne('http://api.test/api/v1.pirate.example/x').request.withCredentials).toBe(false);
  });

  it('serveur : X-Forwarded-For et 4 secondes au plus', () => {
    vi.useFakeTimers();
    const { http, ctrl } = monter('server', { ip: '41.202.1.1' });
    let erreur: unknown;
    http.get(`${BASE}/annonces`).subscribe({ error: (e) => (erreur = e) });
    const requete = ctrl.expectOne(`${BASE}/annonces`);
    expect(requete.request.headers.get('X-Forwarded-For')).toBe('41.202.1.1');
    vi.advanceTimersByTime(3999);
    expect(erreur).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect((erreur as ErreurApi).code).toBe('delai');
    expect(requete.cancelled).toBe(true);
  });

  it("serveur sans adresse connue : pas d'en-tête", () => {
    const { http, ctrl } = monter('server', { ip: null });
    http.get(`${BASE}/annonces`).subscribe();
    expect(ctrl.expectOne(`${BASE}/annonces`).request.headers.has('X-Forwarded-For')).toBe(false);
  });

  it("serveur : l'adresse du visiteur ne part que vers l'API", () => {
    const { http, ctrl } = monter('server', { ip: '41.202.1.1' });
    http.get('https://ailleurs.test/x').subscribe();
    expect(ctrl.expectOne('https://ailleurs.test/x').request.headers.has('X-Forwarded-For')).toBe(false);
  });

  it('navigateur : ni en-tête ni délai', () => {
    vi.useFakeTimers();
    const { http, ctrl } = monter('browser', { ip: '41.202.1.1' });
    let erreur: unknown;
    http.get(`${BASE}/annonces`).subscribe({ error: (e) => (erreur = e) });
    const requete = ctrl.expectOne(`${BASE}/annonces`);
    expect(requete.request.headers.has('X-Forwarded-For')).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(erreur).toBeUndefined();
    expect(requete.cancelled).toBe(false);
  });

  it('les erreurs deviennent des ErreurApi', () => {
    const { http, ctrl } = monter('browser');
    let erreur: unknown;
    http.post(`${BASE}/bailleur/annonces/BN-1234/libre`, {}).subscribe({ error: (e) => (erreur = e) });
    ctrl.expectOne(`${BASE}/bailleur/annonces/BN-1234/libre`).flush({ code: 'masquee_par_equipe', message: 'Masquée' }, { status: 409, statusText: 'Conflict' });
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect((erreur as ErreurApi).code).toBe('masquee_par_equipe');
  });
});
