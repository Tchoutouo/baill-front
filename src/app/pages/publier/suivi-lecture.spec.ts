import { TestBed } from '@angular/core/testing';
import { MARQUES_VIDES } from '../../regles/lecture';
import { AideGardee } from './brouillon';
import { SuiviLecture } from './suivi-lecture';

const aide: AideGardee = {
  texte: 'Studio meublé à Bastos',
  marques: { champs: { type: 'dit', price_night: 'dit' }, equipements: { wifi: 'vu', forage: 'dit' }, couverture: 't1', retires: [] },
  alertes: [
    { photo: 't1', motif: 'plaque' },
    { photo: 't2', motif: 'floue' },
    { photo: 't1', motif: 'personne' },
  ],
  utilisee: true,
  couvertureChoisie: false,
  gardees: [],
};

describe('SuiviLecture', () => {
  let suivi: SuiviLecture;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [SuiviLecture] });
    suivi = TestBed.inject(SuiviLecture);
  });

  it('garderPhoto retient la photo, une fois', () => {
    suivi.alertes.set([{ photo: 't1', motif: 'floue' }]);
    suivi.garderPhoto('t1');
    suivi.garderPhoto('t1');
    expect(suivi.alertes()).toEqual([]);
    expect(suivi.gardees()).toEqual(['t1']);
    expect(suivi.etat()?.gardees).toEqual(['t1']);
    suivi.vider();
    expect(suivi.gardees()).toEqual([]);
  });

  it("etat est null tant que rien n'a servi", () => {
    expect(suivi.etat()).toBeNull();
    suivi.texte.set('Studio');
    expect(suivi.etat()).toEqual({ texte: 'Studio', marques: MARQUES_VIDES, alertes: [], utilisee: false, couvertureChoisie: false, gardees: [] });
  });

  it('restaurer puis etat rend la même aide', () => {
    suivi.restaurer(aide);
    expect(suivi.etat()).toEqual(aide);
    suivi.restaurer(null);
    expect(suivi.etat()).toBeNull();
  });

  it('oublierPhoto retire seulement les alertes de cette photo', () => {
    suivi.restaurer(aide);
    suivi.oublierPhoto('t1');
    expect(suivi.alertes()).toEqual([{ photo: 't2', motif: 'floue' }]);
    expect(suivi.couvertureMarquee('t1')).toBe(false);
  });

  it('garderPhoto retire les alertes et garde la couverture proposée', () => {
    suivi.restaurer(aide);
    suivi.garderPhoto('t1');
    expect(suivi.alertes()).toEqual([{ photo: 't2', motif: 'floue' }]);
    expect(suivi.couvertureMarquee('t1')).toBe(true);
  });

  it('lit et efface les marques', () => {
    suivi.restaurer(aide);
    expect(suivi.source('type')).toBe('dit');
    expect(suivi.source('quartier')).toBeNull();
    expect(suivi.sourceEquipement('wifi')).toBe('vu');
    expect(suivi.couvertureMarquee('t1')).toBe(true);
    expect(suivi.couvertureMarquee('t2')).toBe(false);

    suivi.effacer('type');
    suivi.effacerEquipement('wifi');
    expect(suivi.source('type')).toBeNull();
    expect(suivi.sourceEquipement('wifi')).toBeNull();
    expect(suivi.sourceEquipement('forage')).toBe('dit');

    suivi.effacerEtape(3);
    expect(suivi.source('price_night')).toBeNull();
    suivi.effacerCouverture();
    expect(suivi.couvertureMarquee('t1')).toBe(false);
  });

  it('choisirCouverture retire la marque et retient le choix', () => {
    suivi.restaurer(aide);
    suivi.choisirCouverture();
    expect(suivi.couvertureMarquee('t1')).toBe(false);
    expect(suivi.couvertureChoisie()).toBe(true);
    expect(suivi.etat()?.couvertureChoisie).toBe(true);
  });

  it('vider oublie tout', () => {
    suivi.restaurer(aide);
    suivi.vider();
    expect(suivi.etat()).toBeNull();
    expect(suivi.texte()).toBe('');
  });
});
