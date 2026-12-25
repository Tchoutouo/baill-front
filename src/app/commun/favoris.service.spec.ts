import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Stockage } from '../api/stockage';
import { FavorisService } from './favoris.service';

function favoris(plateforme: 'browser' | 'server' = 'browser'): FavorisService {
  TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: plateforme }] });
  return TestBed.inject(FavorisService);
}

const garde = () => JSON.parse(localStorage.getItem('bn.favoris') ?? 'null');

describe('FavorisService', () => {
  beforeEach(() => localStorage.clear());

  it('basculer ajoute puis retire, et garde la liste', () => {
    const service = favoris();
    service.basculer('BN-1');
    expect(service.estFavori('BN-1')).toBe(true);
    expect(garde()).toEqual(['BN-1']);
    service.basculer('BN-1');
    expect(service.estFavori('BN-1')).toBe(false);
    expect(garde()).toEqual([]);
  });

  it('le dernier ajouté en tête', () => {
    const service = favoris();
    service.basculer('BN-1');
    service.basculer('BN-2');
    expect(service.refs()).toEqual(['BN-2', 'BN-1']);
  });

  it('relit la liste gardée sur le téléphone', () => {
    localStorage.setItem('bn.favoris', JSON.stringify(['A', 'B']));
    expect(favoris().refs()).toEqual(['A', 'B']);
  });

  it('synchroniser', () => {
    localStorage.setItem('bn.favoris', JSON.stringify(['A', 'B', 'C']));
    const service = favoris();
    expect(service.synchroniser(['A', 'C'])).toBe(1);
    expect(service.refs()).toEqual(['A', 'C']);
    expect(garde()).toEqual(['A', 'C']);
    expect(service.synchroniser(['A', 'C', 'D'])).toBe(0);
  });

  it('50 au plus', () => {
    const service = favoris();
    for (let n = 1; n <= 51; n++) {
      service.basculer(`R${n}`);
    }
    expect(service.refs().length).toBe(50);
    expect(service.refs()[0]).toBe('R51');
    expect(service.estFavori('R1')).toBe(false);
  });

  it('stockage plein : la liste en mémoire reste juste', () => {
    TestBed.configureTestingModule({ providers: [{ provide: Stockage, useValue: { lire: <T>(_c: string, d: T) => d, ecrire: () => false } }] });
    const service = TestBed.inject(FavorisService);
    expect(() => service.basculer('BN-1')).not.toThrow();
    expect(service.refs()).toEqual(['BN-1']);
  });

  it('une valeur abîmée dans le stockage donne une liste propre', () => {
    localStorage.setItem('bn.favoris', JSON.stringify(['A', 3, null, 'B']));
    expect(favoris().refs()).toEqual(['A', 'B']);
    TestBed.resetTestingModule();
    localStorage.setItem('bn.favoris', JSON.stringify({ A: true }));
    expect(favoris().refs()).toEqual([]);
  });

  it('sur le serveur, la liste est vide', () => {
    localStorage.setItem('bn.favoris', JSON.stringify(['A']));
    expect(favoris('server').refs()).toEqual([]);
  });
});
