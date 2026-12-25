import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Stockage } from './stockage';

describe('Stockage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function stockage(plateforme: 'browser' | 'server' = 'browser'): Stockage {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: plateforme }] });
    return TestBed.inject(Stockage);
  }

  it('relit ce qui a été écrit', () => {
    const s = stockage();
    expect(s.ecrire('favoris', ['BN-1234'])).toBe(true);
    expect(s.lire<string[]>('favoris', [])).toEqual(['BN-1234']);
    s.retirer('favoris');
    expect(s.lire<string[]>('favoris', [])).toEqual([]);
  });

  it('valeur par défaut si la clé manque ou si le JSON est abîmé', () => {
    const s = stockage();
    expect(s.lire('absente', 7)).toBe(7);
    localStorage.setItem('abimee', '{pas du json');
    expect(s.lire('abimee', 'défaut')).toBe('défaut');
  });

  it('ecrire renvoie false quand le quota est plein', () => {
    const s = stockage();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('', 'QuotaExceededError');
    });
    expect(() => s.ecrire('favoris', ['BN-1234'])).not.toThrow();
    expect(s.ecrire('favoris', ['BN-1234'])).toBe(false);
  });

  it('la session a les mêmes règles', () => {
    const s = stockage();
    expect(s.ecrireSession('brouillon', { titre: 'Studio' })).toBe(true);
    expect(s.lireSession('brouillon', null)).toEqual({ titre: 'Studio' });
    expect(localStorage.getItem('brouillon')).toBeNull();
    sessionStorage.setItem('abimee', '{');
    expect(s.lireSession('abimee', 1)).toBe(1);
  });

  it('sur le serveur, rien n’est lu ni écrit', () => {
    localStorage.setItem('favoris', JSON.stringify(['BN-1']));
    const s = stockage('server');
    expect(s.lire<string[]>('favoris', [])).toEqual([]);
    expect(s.ecrire('autre', 1)).toBe(false);
    expect(localStorage.getItem('autre')).toBeNull();
  });
});
