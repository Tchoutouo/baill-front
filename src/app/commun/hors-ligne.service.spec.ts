import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Fiche } from '../api/modeles';
import { Stockage } from '../api/stockage';
import { HorsLigneService } from './hors-ligne.service';

function fiche(reference: string): Fiche {
  return {
    reference,
    slug: 'studio-meuble-lumineux',
    title: `Annonce ${reference}`,
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'bastos', name: 'Bastos', status: 'valide', map: null },
    photo: null,
    price_month: null,
    entry_total: null,
    commission: null,
    price_night: 15000,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
    description: 'Studio lumineux.',
    landmark: null,
    photos: [],
    equipments: [],
    entry: null,
    stay_deposit: null,
    publisher_info: { kind: 'proprietaire', first_name: null, initial: null, member_since: null },
  };
}

const refs = (liste: Fiche[]) => liste.map((f) => f.reference);

describe('HorsLigneService', () => {
  beforeEach(() => localStorage.clear());

  it('une copie gardée avant les villes (sans ville ni statut de quartier) se relit à Yaoundé, sans casser la fiche', () => {
    const { ville: _ville, ...sansVille } = fiche('BN-1000');
    const ancienne = { ...sansVille, quartier: { slug: 'bastos', name: 'Bastos', map: null } };
    localStorage.setItem('bn.hors-ligne', JSON.stringify([ancienne]));
    const service = TestBed.inject(HorsLigneService);

    const relue = service.lire('BN-1000');

    expect(relue?.ville).toEqual({ slug: 'yaounde', name: 'Yaoundé' });
    expect(relue?.quartier).toEqual({ slug: 'bastos', name: 'Bastos', map: null, status: 'valide' });
  });
  afterEach(() => localStorage.clear());

  it("les 10 dernières, la plus récente d'abord, sans doublon", () => {
    const service = TestBed.inject(HorsLigneService);
    service.garder(fiche('BN-A'));
    service.garder(fiche('BN-B'));
    service.garder(fiche('BN-A'));
    expect(refs(service.liste())).toEqual(['BN-A', 'BN-B']);

    for (let n = 1; n <= 10; n++) {
      service.garder(fiche(`BN-${n}`));
    }
    const liste = service.liste();
    expect(liste.length).toBe(10);
    expect(liste[0].reference).toBe('BN-10');
    expect(refs(liste).filter((r) => r === 'BN-A').length).toBeLessThanOrEqual(1);
    // Gardées dans bn.hors-ligne : une nouvelle visite les retrouve.
    expect(refs(JSON.parse(localStorage.getItem('bn.hors-ligne') ?? '[]'))).toEqual(refs(liste));
  });

  it('quota plein : les plus anciennes partent', () => {
    let gardees: unknown = [];
    const ecrire = vi.fn((_cle: string, valeur: unknown) => {
      if ((valeur as Fiche[]).length > 3) {
        return false;
      }
      gardees = valeur;
      return true;
    });
    TestBed.configureTestingModule({
      providers: [{ provide: Stockage, useValue: { lire: () => gardees, ecrire } }],
    });
    const service = TestBed.inject(HorsLigneService);
    for (const ref of ['BN-1', 'BN-2', 'BN-3', 'BN-4', 'BN-5']) {
      service.garder(fiche(ref));
    }
    expect(refs(service.liste())).toEqual(['BN-5', 'BN-4', 'BN-3']);
  });

  it('lire', () => {
    const service = TestBed.inject(HorsLigneService);
    service.garder(fiche('BN-2317'));
    service.garder(fiche('BN-0042'));
    expect(service.lire('BN-2317')?.title).toBe('Annonce BN-2317');
    expect(service.lire('bn-2317')?.reference).toBe('BN-2317');
    expect(service.lire('BN-0000')).toBeNull();
  });

  it('une copie abîmée est ignorée, sans erreur', () => {
    localStorage.setItem('bn.hors-ligne', JSON.stringify([{ reference: 'BN-1' }, 'texte', null, fiche('BN-2')]));
    const service = TestBed.inject(HorsLigneService);
    expect(refs(service.liste())).toEqual(['BN-2']);
    expect(service.lire('BN-1')).toBeNull();
  });

  it('sur le serveur : rien de gardé', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const service = TestBed.inject(HorsLigneService);
    service.garder(fiche('BN-1'));
    expect(service.liste()).toEqual([]);
    expect(localStorage.getItem('bn.hors-ligne')).toBeNull();
  });
});
