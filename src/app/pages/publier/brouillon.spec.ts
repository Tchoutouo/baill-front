import { TestBed } from '@angular/core/testing';
import { Photo } from '../../api/modeles';
import { MODELE_VIDE } from '../../regles/annonce-form';
import { AideGardee, Brouillon, BrouillonService } from './brouillon';

const photo: Photo = { token: 'a'.repeat(32), status: 'prete', color: '#7a8b6c', width: 800, height: 600, sizes: [{ w: 400, url: 'https://exemple.cm/p-400.jpg' }] };

const brouillon: Brouillon = {
  version: 3,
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

  /** Le modèle tel qu'une version 1 ou 2 l'écrivait : ni ville ni quartier tapé. */
  const { ville: _v, quartier_propose: _p, ...modeleAvantVilles } = brouillon.modele;

  it('un brouillon de version 1 reste lisible', () => {
    const { aide: _sansAide, ...v1 } = { ...brouillon, version: 1, modele: modeleAvantVilles };
    localStorage.setItem('bn.brouillon', JSON.stringify(v1));
    expect(service.lire()).toEqual({ ...brouillon, aide: null });
  });

  it('un brouillon de version 2 (sans ville) s’ouvre à Yaoundé, son quartier gardé', () => {
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, version: 2, aide, modele: modeleAvantVilles }));
    expect(service.lire()).toEqual({ ...brouillon, aide });
    expect(service.lire()?.modele).toMatchObject({ ville: 'yaounde', quartier: 'melen', quartier_propose: null });
  });

  it('la version 3 garde la ville et le quartier tapé ; une ville illisible donne Yaoundé ; le nom tapé est coupé à 60', () => {
    const garoua = { ...brouillon, modele: { ...brouillon.modele, ville: 'garoua', quartier: null, quartier_propose: 'Poumpoumré' } };
    localStorage.setItem('bn.brouillon', JSON.stringify(garoua));
    expect(service.lire()).toEqual(garoua);
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, modele: { ...brouillon.modele, ville: 'Douala!' } }));
    expect(service.lire()?.modele.ville).toBe('yaounde');
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, modele: { ...brouillon.modele, ville: 42 } }));
    expect(service.lire()?.modele.ville).toBe('yaounde');
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, modele: { ...brouillon.modele, quartier: null, quartier_propose: 'B'.repeat(80) } }));
    expect(service.lire()?.modele.quartier_propose).toBe('B'.repeat(60));
    // Un nom tapé vide reste « tapé » : le champ du nom reste ouvert.
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, modele: { ...brouillon.modele, quartier: null, quartier_propose: '' } }));
    expect(service.lire()?.modele.quartier_propose).toBe('');
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, modele: { ...brouillon.modele, quartier_propose: 7 } }));
    expect(service.lire()?.modele.quartier_propose).toBeNull();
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
    localStorage.setItem('bn.brouillon', JSON.stringify({ ...brouillon, version: 4 }));
    expect(service.lire()).toBeNull();
    localStorage.setItem('bn.brouillon', '{"version":3,');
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
