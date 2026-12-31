import { PLATFORM_ID, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Ville } from '../api/modeles';
import { ReferentielService } from '../api/referentiel.service';
import { Stockage } from '../api/stockage';
import { VILLES } from '../../testing/referentiel';
import { VilleChoisie } from './ville-choisie.service';

/** La liste des villes ouvertes, venue (par défaut) ou encore vide. */
let villes: WritableSignal<Ville[]>;

function service(plateforme: 'browser' | 'server' = 'browser', liste: Ville[] = VILLES): VilleChoisie {
  villes = signal(liste);
  TestBed.configureTestingModule({
    providers: [
      { provide: PLATFORM_ID, useValue: plateforme },
      { provide: ReferentielService, useValue: { villes } },
    ],
  });
  return TestBed.inject(VilleChoisie);
}

const garde = () => JSON.parse(localStorage.getItem('bn.ville') ?? 'null');

describe('VilleChoisie', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('une ville gardée que la liste ne connaît pas (fermée depuis, ou mal écrite) donne Yaoundé une fois la liste venue', () => {
    localStorage.setItem('bn.ville', JSON.stringify('libreville'));
    const choisie = service('browser', []);
    expect(choisie.slug()).toBe('libreville');

    villes.set(VILLES);

    expect(choisie.slug()).toBe('yaounde');
  });

  it('choisir une ville que la liste ne connaît pas ne change rien et ne garde rien', () => {
    const choisie = service();
    choisie.choisir('libreville');
    expect(choisie.slug()).toBe('yaounde');
    expect(garde()).toBeNull();
  });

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
