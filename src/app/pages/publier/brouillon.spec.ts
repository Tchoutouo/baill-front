import { TestBed } from '@angular/core/testing';
import { Photo } from '../../api/modeles';
import { MODELE_VIDE } from '../../regles/annonce-form';
import { Brouillon, BrouillonService } from './brouillon';

const photo: Photo = { token: 'a'.repeat(32), status: 'prete', color: '#7a8b6c', width: 800, height: 600, sizes: [{ w: 400, url: 'https://exemple.cm/p-400.jpg' }] };

const brouillon: Brouillon = {
  version: 1,
  enregistre: 1766700000000,
  etape: 3,
  modele: { ...MODELE_VIDE, publisher: 'agent', furnished: false, type: 'chambre', quartier: 'melen', price_month: 25000 },
  photos: [photo],
};

describe('BrouillonService', () => {
  let service: BrouillonService;

  beforeEach(() => {
    service = TestBed.inject(BrouillonService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('relit le brouillon', () => {
    expect(service.ecrire(brouillon)).toBe(true);
    expect(JSON.parse(localStorage.getItem('bn.brouillon') ?? 'null')).toEqual(brouillon);
    expect(service.lire()).toEqual(brouillon);
    service.effacer();
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
    expect(service.lire()).toBeNull();
  });

  it('autre version : ignoré', () => {
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, version: 2 }));
    expect(service.lire()).toBeNull();
    localStorage.setItem('bn.brouillon', '{"version":1,');
    expect(service.lire()).toBeNull();
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, etape: 9 }));
    expect(service.lire()).toBeNull();
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, modele: 'rien' }));
    expect(service.lire()).toBeNull();
  });

  it("stockage plein : pas d'exception, et l'écriture dit qu'elle a échoué", () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Plein', 'QuotaExceededError');
    });
    let garde: boolean | undefined;
    expect(() => (garde = service.ecrire(brouillon))).not.toThrow();
    expect(garde).toBe(false);
    expect(service.lire()).toBeNull();
  });

  it("l'heure de réception de chaque photo est gardée ; une heure illisible est oubliée", () => {
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, photos: [{ ...photo, recue: 1766690000000 }, { ...photo, recue: 'hier' }] }));
    expect(service.lire()?.photos).toEqual([{ ...photo, recue: 1766690000000 }, photo]);
  });

  it('un brouillon abîmé est remis en forme, champ par champ', () => {
    localStorage.setItem(
      'bn.brouillon',
      JSON.stringify({
        ...brouillon,
        modele: { publisher: 'pirate', furnished: 'oui', type: 'chambre', price_month: '25000', equipments: ['wifi', 3], title: 12 },
        photos: [photo, { token: 5 }, null],
      }),
    );
    expect(service.lire()).toEqual({
      ...brouillon,
      modele: { ...MODELE_VIDE, type: 'chambre', equipments: ['wifi'] },
      photos: [photo],
    });
  });
});
