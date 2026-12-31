import { TestBed } from '@angular/core/testing';
import { Photo } from '../../api/modeles';
import { MODELE_VIDE } from '../../regles/annonce-form';
import { AideGardee, Brouillon, BrouillonService } from './brouillon';

const photo: Photo = { token: 'a'.repeat(32), status: 'prete', color: '#7a8b6c', width: 800, height: 600, sizes: [{ w: 400, url: 'https://exemple.cm/p-400.jpg' }] };

const brouillon: Brouillon = {
  version: 2,
  enregistre: 1766700000000,
  etape: 3,
  modele: { ...MODELE_VIDE, publisher: 'agent', furnished: false, type: 'chambre', quartier: 'melen', price_month: 25000 },
  photos: [photo],
  aide: null,
};

const aide: AideGardee = {
  texte: 'Studio meublé à Bastos, 25 000 la nuit',
  marques: { champs: { type: 'dit' }, equipements: { gardien: 'vu' }, couverture: 't1', retires: ['wifi'] },
  alertes: [{ photo: 't1', motif: 'plaque' }],
  utilisee: true,
  couvertureChoisie: true,
  gardees: ['t2'],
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

  it('un brouillon de version 1 reste lisible', () => {
    const { aide: _sansAide, ...v1 } = { ...brouillon, version: 1 };
    localStorage.setItem('bn.brouillon', JSON.stringify(v1));
    expect(service.lire()).toEqual({ ...brouillon, aide: null });
  });

  it("l'étape 0 est gardée", () => {
    service.ecrire({ ...brouillon, etape: 0 });
    expect(service.lire()?.etape).toBe(0);
  });

  it("une étape 0 dans un brouillon de version 1 n'est pas lisible", () => {
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, version: 1, etape: 0 }));
    expect(service.lire()).toBeNull();
  });

  it("l'aide est gardée", () => {
    service.ecrire({ ...brouillon, etape: 0, aide });
    expect(service.lire()?.aide).toEqual(aide);
  });

  it('une aide retouchée est nettoyée', () => {
    const retouchee = {
      texte: 'a'.repeat(1200),
      marques: { champs: { whatsapp_phone: 'dit', type: 'invente', quartier: 'vu' }, equipements: { gardien: 'vu', wifi: 'oui', 3: 'dit' }, couverture: 12, retires: ['forage', 7, null] },
      alertes: [{ photo: 't1', motif: 'autre' }, { photo: 7, motif: 'floue' }, { photo: 't2', motif: 'sombre' }],
      utilisee: 'oui',
      gardees: ['t1', 4, null],
    };
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, aide: retouchee }));
    expect(service.lire()?.aide).toEqual({
      texte: 'a'.repeat(1000),
      marques: { champs: { quartier: 'vu' }, equipements: { gardien: 'vu', 3: 'dit' }, couverture: null, retires: ['forage'] },
      alertes: [{ photo: 't2', motif: 'sombre' }],
      utilisee: false,
      couvertureChoisie: false,
      gardees: ['t1'],
    });
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, aide: 'rien' }));
    expect(service.lire()?.aide).toBeNull();
  });

  it('autre version : ignoré', () => {
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, version: 3 }));
    expect(service.lire()).toBeNull();
    localStorage.setItem('bn.brouillon', '{"version":2,');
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
