import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { ErreurApi } from './erreurs';
import { Photo } from './modeles';
import { EnvoiPhoto, FABRIQUE_XHR, PhotosApi } from './photos.api';

const BASE = 'http://api.test/api/v1';

/** Un faux XMLHttpRequest : seuls les membres dont PhotosApi se sert. */
class FauxXhr {
  static dernier: FauxXhr;
  methode = '';
  url = '';
  corps: unknown = null;
  entetes: Record<string, string> = {};
  withCredentials = false;
  status = 0;
  responseText = '';
  upload: { onprogress: ((e: Partial<ProgressEvent>) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  abort = vi.fn();

  constructor() {
    FauxXhr.dernier = this;
  }

  open(methode: string, url: string): void {
    this.methode = methode;
    this.url = url;
  }

  setRequestHeader(nom: string, valeur: string): void {
    this.entetes[nom] = valeur;
  }

  send(corps: unknown): void {
    this.corps = corps;
  }
}

const photo: Photo = { token: 'jeton-1', status: 'en_cours', width: 1600, height: 1200, color: '#a08060', sizes: [] };

function monter() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE, useValue: BASE },
      { provide: FABRIQUE_XHR, useValue: () => new FauxXhr() as unknown as XMLHttpRequest },
    ],
  });
  return { api: TestBed.inject(PhotosApi), ctrl: TestBed.inject(HttpTestingController) };
}

describe('PhotosApi', () => {
  it('émet la progression puis la photo', () => {
    const { api } = monter();
    const etats: EnvoiPhoto[] = [];
    let fini = false;
    api.envoyer(new Blob(['x'], { type: 'image/jpeg' }), 'salon.jpg').subscribe({ next: (e) => etats.push(e), complete: () => (fini = true) });
    const xhr = FauxXhr.dernier;
    expect(xhr.methode).toBe('POST');
    expect(xhr.url).toBe(`${BASE}/photos`);
    expect(xhr.entetes['Accept']).toBe('application/json');
    expect(xhr.withCredentials).toBe(true);
    const envoye = (xhr.corps as FormData).get('photo') as File;
    expect(envoye).toBeInstanceOf(Blob);
    expect(envoye.name).toBe('salon.jpg');
    xhr.upload.onprogress!({ loaded: 50, total: 100, lengthComputable: true });
    xhr.status = 201;
    xhr.responseText = JSON.stringify(photo);
    xhr.onload!();
    expect(etats).toEqual([
      { etat: 'progression', pourcentage: 50 },
      { etat: 'fin', photo },
    ]);
    expect(fini).toBe(true);
    expect(xhr.abort).not.toHaveBeenCalled();
  });

  it('422 → ErreurApi avec les champs', () => {
    const { api } = monter();
    let erreur: unknown;
    api.envoyer(new Blob(['x']), 'petite.jpg').subscribe({ error: (e) => (erreur = e) });
    const xhr = FauxXhr.dernier;
    xhr.status = 422;
    xhr.responseText = JSON.stringify({ message: 'La photo est trop petite.', errors: { photo: ['400 px de large au moins'] } });
    xhr.onload!();
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect((erreur as ErreurApi).statut).toBe(422);
    expect((erreur as ErreurApi).champs['photo']).toEqual(['400 px de large au moins']);
  });

  it('coupure du réseau → ErreurApi « reseau »', () => {
    const { api } = monter();
    let erreur: unknown;
    api.envoyer(new Blob(['x']), 'salon.jpg').subscribe({ error: (e) => (erreur = e) });
    FauxXhr.dernier.onerror!();
    expect((erreur as ErreurApi).code).toBe('reseau');
  });

  it('désabonnement → abort()', () => {
    const { api } = monter();
    const abonnement = api.envoyer(new Blob(['x']), 'salon.jpg').subscribe();
    abonnement.unsubscribe();
    expect(FauxXhr.dernier.abort).toHaveBeenCalledTimes(1);
  });

  describe('un envoi qui ne donne plus de nouvelles', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('est abandonné après 45 s sans progression ni réponse : ErreurApi « delai », que la file propose de renvoyer', () => {
      const { api } = monter();
      let erreur: unknown;
      api.envoyer(new Blob(['x']), 'salon.jpg').subscribe({ error: (e) => (erreur = e) });
      const xhr = FauxXhr.dernier;
      // Chaque progression relance l'attente : une connexion lente mais vivante n'est pas abandonnée.
      vi.advanceTimersByTime(44_999);
      xhr.upload.onprogress!({ loaded: 10, total: 100, lengthComputable: true });
      vi.advanceTimersByTime(44_999);
      expect(erreur).toBeUndefined();
      expect(xhr.abort).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(erreur).toBeInstanceOf(ErreurApi);
      expect((erreur as ErreurApi).statut).toBe(0);
      expect((erreur as ErreurApi).code).toBe('delai');
      expect(xhr.abort).toHaveBeenCalledTimes(1);
    });

    it('la réponse ou le désabonnement arrêtent la surveillance', () => {
      const { api } = monter();
      api.envoyer(new Blob(['x']), 'salon.jpg').subscribe();
      const xhr = FauxXhr.dernier;
      xhr.status = 201;
      xhr.responseText = JSON.stringify(photo);
      xhr.onload!();
      expect(vi.getTimerCount()).toBe(0);
      api.envoyer(new Blob(['x']), 'cuisine.jpg').subscribe().unsubscribe();
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(90_000);
      expect(xhr.abort).not.toHaveBeenCalled();
    });
  });

  it('lire une photo par son jeton', () => {
    const { api, ctrl } = monter();
    let lue: unknown;
    api.lire('jeton-1').subscribe((p) => (lue = p));
    ctrl.expectOne(`${BASE}/photos/jeton-1`).flush({ ...photo, status: 'prete' });
    expect((lue as Photo).status).toBe('prete');
  });
});
