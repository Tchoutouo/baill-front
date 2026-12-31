import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { AideIa } from './modeles';
import { PublicationApi } from './publication.api';

const BASE = 'http://api.test/api/v1';

function monter(locale = 'fr') {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE, useValue: BASE }, { provide: LOCALE_ID, useValue: locale }],
  });
  return { api: TestBed.inject(PublicationApi), ctrl: TestBed.inject(HttpTestingController) };
}

const TOUT_FAUX: AideIa = { lecture: false, voix: false, whatsapp: null };

describe('PublicationApi', () => {
  afterEach(() => vi.useRealTimers());

  it('aide lit la disponibilité', () => {
    const { api, ctrl } = monter();
    let aide: AideIa | undefined;
    api.aide().subscribe((a) => (aide = a));
    const requete = ctrl.expectOne(`${BASE}/publication/aide`);
    expect(requete.request.method).toBe('GET');
    requete.flush({ lecture: true, voix: false, whatsapp: '+237699001122' });
    expect(aide).toEqual({ lecture: true, voix: false, whatsapp: '+237699001122' });
  });

  it('aide en panne rend tout faux', () => {
    const { api, ctrl } = monter();
    let aide: AideIa | undefined;
    api.aide().subscribe((a) => (aide = a));
    ctrl.expectOne(`${BASE}/publication/aide`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Erreur' });
    expect(aide).toEqual(TOUT_FAUX);
  });

  it('aide sans réponse rend tout faux après 3 secondes', () => {
    vi.useFakeTimers();
    const { api, ctrl } = monter();
    let aide: AideIa | undefined;
    api.aide().subscribe((a) => (aide = a));
    const requete = ctrl.expectOne(`${BASE}/publication/aide`);
    vi.advanceTimersByTime(2_999);
    expect(aide).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(aide).toEqual(TOUT_FAUX);
    expect(requete.cancelled).toBe(true);
  });

  it('transcrire envoie la note et la durée', () => {
    const { api, ctrl } = monter();
    let texte = '';
    api.transcrire(new Blob(['x'], { type: 'audio/webm;codecs=opus' }), 12).subscribe((t) => (texte = t));
    const requete = ctrl.expectOne(`${BASE}/notes-vocales`);
    expect(requete.request.method).toBe('POST');
    const corps = requete.request.body as FormData;
    expect(corps).toBeInstanceOf(FormData);
    expect((corps.get('note') as File).name).toBe('note.webm');
    expect(corps.get('duree')).toBe('12');
    requete.flush({ texte: 'Studio à Bastos' });
    expect(texte).toBe('Studio à Bastos');
  });

  it('transcrire nomme une note mp4', () => {
    const { api, ctrl } = monter();
    api.transcrire(new Blob(['x'], { type: 'audio/mp4' }), 7.4).subscribe();
    const corps = ctrl.expectOne(`${BASE}/notes-vocales`).request.body as FormData;
    expect((corps.get('note') as File).name).toBe('note.mp4');
    expect(corps.get('duree')).toBe('7');
  });

  it('transcrire nomme une note ogg, et webm sans type', () => {
    const { api, ctrl } = monter();
    api.transcrire(new Blob(['x'], { type: 'audio/ogg;codecs=opus' }), 3).subscribe();
    api.transcrire(new Blob(['x']), 3).subscribe();
    const [ogg, sansType] = ctrl.match(`${BASE}/notes-vocales`);
    expect(((ogg.request.body as FormData).get('note') as File).name).toBe('note.ogg');
    expect(((sansType.request.body as FormData).get('note') as File).name).toBe('note.webm');
  });

  it('lire envoie les jetons, le texte, la ville et la langue', () => {
    const { api, ctrl } = monter('fr');
    api.lire(['t1'], 'Studio', 'douala').subscribe();
    const requete = ctrl.expectOne(`${BASE}/publication/lecture`);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body).toEqual({ photos: ['t1'], texte: 'Studio', ville: 'douala', locale: 'fr' });
  });

  it("lire en anglais envoie la langue en", () => {
    const { api, ctrl } = monter('en-US');
    api.lire([], 'Studio', 'yaounde').subscribe();
    expect(ctrl.expectOne(`${BASE}/publication/lecture`).request.body).toEqual({ photos: [], texte: 'Studio', ville: 'yaounde', locale: 'en' });
  });
});
