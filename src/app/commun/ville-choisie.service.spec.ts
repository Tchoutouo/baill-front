import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Stockage } from '../api/stockage';
import { VilleChoisie } from './ville-choisie.service';

function service(plateforme: 'browser' | 'server' = 'browser'): VilleChoisie {
  TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: plateforme }] });
  return TestBed.inject(VilleChoisie);
}

const garde = () => JSON.parse(localStorage.getItem('bn.ville') ?? 'null');

describe('VilleChoisie', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('Yaoundé sans rien de gardé', () => {
    expect(service().slug()).toBe('yaounde');
  });

  it('choisir garde la ville sur le téléphone', () => {
    const villes = service();
    villes.choisir('douala');
    expect(villes.slug()).toBe('douala');
    expect(garde()).toBe('douala');
  });

  it('une nouvelle instance de l’app relit la ville gardée', () => {
    service().choisir('douala');
    TestBed.resetTestingModule();
    expect(service().slug()).toBe('douala');
  });

  it('une valeur gardée qui n’est pas un slug donne Yaoundé', () => {
    for (const valeur of ['<b>', 'Douala', '', 42, 'a'.repeat(61)]) {
      localStorage.setItem('bn.ville', JSON.stringify(valeur));
      expect(service().slug(), String(valeur)).toBe('yaounde');
      TestBed.resetTestingModule();
    }
  });

  it('choisir une valeur qui n’est pas un slug ne change rien', () => {
    const villes = service();
    villes.choisir('douala');
    villes.choisir('Garoua !');
    expect(villes.slug()).toBe('douala');
    expect(garde()).toBe('douala');
  });

  it('sur le serveur : Yaoundé, sans lire le stockage', () => {
    localStorage.setItem('bn.ville', JSON.stringify('douala'));
    const lire = vi.spyOn(Stockage.prototype, 'lire');
    expect(service('server').slug()).toBe('yaounde');
    expect(lire).not.toHaveBeenCalled();
  });
});
