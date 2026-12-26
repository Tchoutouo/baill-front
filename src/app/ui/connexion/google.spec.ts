import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GOOGLE_CLIENT_ID } from '../../config';
import { GoogleIdentite, OptionsBouton } from './google';

const CLIENT = 'client-123.apps.googleusercontent.com';
const OPTIONS: OptionsBouton = { langue: 'fr', largeur: 320, texte: 'continue_with' };
const BOUTON = { type: 'standard', theme: 'outline', size: 'large', shape: 'pill' };

describe('GoogleIdentite', () => {
  afterEach(() => {
    document.getElementById('bn-google-gsi')?.remove();
    delete (window as { google?: unknown }).google;
    vi.useRealTimers();
  });

  function monter(client = CLIENT, plateforme = 'browser'): GoogleIdentite {
    TestBed.configureTestingModule({
      providers: [
        { provide: GOOGLE_CLIENT_ID, useValue: client },
        { provide: PLATFORM_ID, useValue: plateforme },
      ],
    });
    return TestBed.inject(GoogleIdentite);
  }
  const scripts = () => [...document.querySelectorAll<HTMLScriptElement>('script#bn-google-gsi')];
  /** Ce que le script de Google pose dans la page. */
  function poserGoogle() {
    const id = { initialize: vi.fn(), renderButton: vi.fn() };
    (window as { google?: unknown }).google = { accounts: { id } };
    return id;
  }
  const charger = () => scripts()[0].dispatchEvent(new Event('load'));
  const cible = () => document.createElement('div');

  it('charge le script une seule fois', async () => {
    const g = monter();
    expect(g.disponible).toBe(true);
    const a = g.afficherBouton(cible(), OPTIONS, () => undefined);
    const b = g.afficherBouton(cible(), OPTIONS, () => undefined);
    expect(scripts().length).toBe(1);
    expect(scripts()[0].src).toBe('https://accounts.google.com/gsi/client');
    expect(scripts()[0].async).toBe(true);
    poserGoogle();
    charger();
    expect(await a).toBe(true);
    expect(await b).toBe(true);
    expect(await g.afficherBouton(cible(), OPTIONS, () => undefined)).toBe(true);
    expect(scripts().length).toBe(1);
  });

  it('initialise une fois, en petite fenêtre', async () => {
    const g = monter();
    const [c1, c2, c3] = [cible(), cible(), cible()];
    const a = g.afficherBouton(c1, OPTIONS, () => undefined);
    const google = poserGoogle();
    charger();
    await a;
    await g.afficherBouton(c2, { langue: 'en', largeur: 500, texte: 'signup_with' }, () => undefined);
    await g.afficherBouton(c3, { ...OPTIONS, largeur: 120 }, () => undefined);
    expect(google.initialize).toHaveBeenCalledTimes(1);
    expect(google.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: CLIENT, ux_mode: 'popup', context: 'signin', locale: 'fr', callback: expect.any(Function) }),
    );
    expect(google.renderButton).toHaveBeenCalledTimes(3);
    expect(google.renderButton).toHaveBeenNthCalledWith(1, c1, { ...BOUTON, text: 'continue_with', locale: 'fr', width: 320 });
    // Google n'accepte que 200 à 400 pixels.
    expect(google.renderButton).toHaveBeenNthCalledWith(2, c2, { ...BOUTON, text: 'signup_with', locale: 'en', width: 400 });
    expect(google.renderButton).toHaveBeenNthCalledWith(3, c3, { ...BOUTON, text: 'continue_with', locale: 'fr', width: 200 });
  });

  it('le jeton va au dernier bouton affiché', async () => {
    const g = monter();
    const premier = vi.fn();
    const dernier = vi.fn();
    const a = g.afficherBouton(cible(), OPTIONS, premier);
    const google = poserGoogle();
    charger();
    await a;
    await g.afficherBouton(cible(), OPTIONS, dernier);
    google.initialize.mock.calls[0][0].callback({ credential: 'jeton-google' });
    expect(dernier).toHaveBeenCalledWith('jeton-google');
    expect(premier).not.toHaveBeenCalled();
  });

  it('sans identifiant : false, aucun script', async () => {
    const g = monter('');
    expect(g.disponible).toBe(false);
    expect(await g.afficherBouton(cible(), OPTIONS, () => undefined)).toBe(false);
    expect(scripts()).toEqual([]);
  });

  it('côté serveur : false, aucun script', async () => {
    const g = monter(CLIENT, 'server');
    expect(g.disponible).toBe(false);
    expect(await g.afficherBouton(cible(), OPTIONS, () => undefined)).toBe(false);
    expect(scripts()).toEqual([]);
  });

  it("script injoignable : false, puis un nouvel essai à l'affichage suivant", async () => {
    const g = monter();
    const a = g.afficherBouton(cible(), OPTIONS, () => undefined);
    scripts()[0].dispatchEvent(new Event('error'));
    expect(await a).toBe(false);
    expect(scripts()).toEqual([]);

    const b = g.afficherBouton(cible(), OPTIONS, () => undefined);
    expect(scripts().length).toBe(1);
    poserGoogle();
    charger();
    expect(await b).toBe(true);
  });

  it('script chargé sans Google dedans : false', async () => {
    const g = monter();
    const a = g.afficherBouton(cible(), OPTIONS, () => undefined);
    charger();
    expect(await a).toBe(false);
  });

  it('pas chargé en 10 secondes : false', async () => {
    vi.useFakeTimers();
    const g = monter();
    let reponse: boolean | null = null;
    void g.afficherBouton(cible(), OPTIONS, () => undefined).then((r) => (reponse = r));
    await vi.advanceTimersByTimeAsync(9_999);
    expect(reponse).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(reponse).toBe(false);
  });
});
