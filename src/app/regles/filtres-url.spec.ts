import { Comprehension } from '../api/modeles';
import { FILTRES_VIDES, paramsDepuisRecherche, Recherche, rechercheDepuisComprehension, rechercheDepuisParams } from './filtres-url';

describe('rechercheDepuisParams', () => {
  it('lit une adresse complète', () => {
    const r = rechercheDepuisParams({
      q: 'chambre à Melen',
      periode: 'mois',
      type: 'chambre',
      meuble: '1',
      quartier: 'melen,obili',
      min: '20000',
      max: '40000',
      equipements: 'forage,wifi',
      page: '2',
    });
    expect(r.filtres).toEqual({
      periode: 'mois',
      type: 'chambre',
      meuble: true,
      quartier: ['melen', 'obili'],
      min: 20000,
      max: 40000,
      equipements: ['forage', 'wifi'],
      arrivee: null,
      depart: null,
    });
    expect(r.q).toBe('chambre à Melen');
    expect(r.nc).toBeNull();
    expect(r.page).toBe(2);
  });

  it('une adresse vide donne la recherche par défaut', () => {
    expect(rechercheDepuisParams({})).toEqual({ filtres: FILTRES_VIDES, q: null, nc: null, page: 1 });
  });

  it('ignore les valeurs bricolées', () => {
    const r = rechercheDepuisParams({
      periode: 'semaine',
      type: 'chateau',
      meuble: 'peut-etre',
      quartier: 'Melen;DROP,ok-slug',
      min: 'abc',
      max: '-5',
      equipements: '<b>',
      page: '0',
      arrivee: '2027-13-40',
    });
    expect(r.filtres).toEqual({ ...FILTRES_VIDES, quartier: ['ok-slug'] });
    expect(r.page).toBe(1);
  });

  it('meuble 0, listes sans doublon et 10 au plus, espaces tolérées', () => {
    const quartiers = Array.from({ length: 12 }, (_, n) => `q${n}`).join(',');
    const r = rechercheDepuisParams({ meuble: '0', quartier: `melen, melen,${quartiers}`, equipements: 'wifi,wifi,eau_courante' });
    expect(r.filtres.meuble).toBe(false);
    expect(r.filtres.quartier).toEqual(['melen', 'q0', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']);
    expect(r.filtres.equipements).toEqual(['wifi', 'eau_courante']);
  });

  it('min plus grand que max : les deux partent', () => {
    const r = rechercheDepuisParams({ min: '50000', max: '20000' });
    expect(r.filtres.min).toBeNull();
    expect(r.filtres.max).toBeNull();
  });

  it("dates à l'envers, seules, inexistantes ou séjour trop long : retirées", () => {
    for (const p of [
      { arrivee: '2027-01-11', depart: '2027-01-08' },
      { arrivee: '2027-01-01', depart: '2027-04-02' },
      { arrivee: '2027-01-08' },
      { arrivee: '2027-02-27', depart: '2027-02-30' },
    ]) {
      const r = rechercheDepuisParams(p);
      expect([r.filtres.arrivee, r.filtres.depart], JSON.stringify(p)).toEqual([null, null]);
    }
    const r = rechercheDepuisParams({ arrivee: '2027-01-01', depart: '2027-04-01' });
    expect([r.filtres.arrivee, r.filtres.depart]).toEqual(['2027-01-01', '2027-04-01']);
  });

  it('textes coupés à 200 caractères, vides ignorés', () => {
    const r = rechercheDepuisParams({ q: 'a'.repeat(250), nc: '   ' });
    expect(r.q).toBe('a'.repeat(200));
    expect(r.nc).toBeNull();
  });

  it('une valeur répétée dans l’adresse (un tableau) est ignorée sans erreur', () => {
    const p = { quartier: ['melen', 'obili'] } as unknown as Record<string, string | undefined>;
    expect(rechercheDepuisParams(p).filtres.quartier).toEqual([]);
  });

  it('les slugs et codes inconnus restent', () => {
    expect(rechercheDepuisParams({ quartier: 'quartier-disparu' }).filtres.quartier).toEqual(['quartier-disparu']);
  });
});

describe('paramsDepuisRecherche', () => {
  it('aller-retour', () => {
    const p = { q: 'studio', periode: 'nuit', quartier: 'bastos', arrivee: '2027-01-08', depart: '2027-01-11' };
    expect(paramsDepuisRecherche(rechercheDepuisParams(p))).toEqual(p);
  });

  it('ordre fixe, sans les vides', () => {
    const r: Recherche = {
      filtres: { ...FILTRES_VIDES, type: 'chambre', quartier: ['melen'], max: 40000 },
      q: 'chambre à Melen',
      nc: null,
      page: 1,
    };
    expect(Object.keys(paramsDepuisRecherche(r))).toEqual(['q', 'periode', 'type', 'quartier', 'max']);
  });

  it('toutes les clés, dans l’ordre', () => {
    const r: Recherche = {
      filtres: {
        periode: 'nuit',
        type: 'studio',
        meuble: false,
        quartier: ['bastos', 'golf'],
        min: 10000,
        max: 30000,
        equipements: ['wifi'],
        arrivee: '2027-01-08',
        depart: '2027-01-11',
      },
      q: 'studio',
      nc: 'calme',
      page: 3,
    };
    expect(paramsDepuisRecherche(r)).toEqual({
      q: 'studio',
      periode: 'nuit',
      type: 'studio',
      meuble: '0',
      quartier: 'bastos,golf',
      min: '10000',
      max: '30000',
      equipements: 'wifi',
      arrivee: '2027-01-08',
      depart: '2027-01-11',
      nc: 'calme',
      page: '3',
    });
    expect(Object.keys(paramsDepuisRecherche(r))).toEqual(['q', 'periode', 'type', 'meuble', 'quartier', 'min', 'max', 'equipements', 'arrivee', 'depart', 'nc', 'page']);
  });
});

describe('rechercheDepuisComprehension', () => {
  const comprehension = (modif: Partial<Comprehension['filters']>, tabs = { mois: 14, nuit: 2 }): Comprehension => ({
    filters: {
      periode: null,
      type: 'chambre',
      meuble: null,
      quartier: [{ slug: 'melen', name: 'Melen' }],
      min: null,
      max: 40000,
      arrivee: null,
      depart: null,
      nuits: null,
      equipements: [],
      non_compris: 'moderne',
      ...modif,
    },
    source: 'regles',
    tabs,
    ville: 'yaounde',
  });

  it('depuis « comprendre »', () => {
    const phrase = 'chambre moderne à Melen, moins de 40 000';
    const r = rechercheDepuisComprehension(comprehension({}), phrase);
    expect(r).toEqual({
      filtres: { ...FILTRES_VIDES, type: 'chambre', quartier: ['melen'], max: 40000 },
      q: phrase,
      nc: 'moderne',
      page: 1,
    });
  });

  it("onglet nuit quand il n'y a que des nuits", () => {
    expect(rechercheDepuisComprehension(comprehension({}, { mois: 0, nuit: 3 }), 'studio').filtres.periode).toBe('nuit');
    expect(rechercheDepuisComprehension(comprehension({}, { mois: 0, nuit: 0 }), 'studio').filtres.periode).toBe('mois');
    expect(rechercheDepuisComprehension(comprehension({ periode: 'nuit' }), 'studio').filtres.periode).toBe('nuit');
  });

  it('les dates comprises, mais pas des nuits sans dates', () => {
    const avec = rechercheDepuisComprehension(comprehension({ periode: 'nuit', arrivee: '2027-01-08', depart: '2027-01-11', nuits: 3 }), 'studio');
    expect([avec.filtres.arrivee, avec.filtres.depart]).toEqual(['2027-01-08', '2027-01-11']);
    const sans = rechercheDepuisComprehension(comprehension({ periode: 'nuit', nuits: 3 }), 'studio');
    expect([sans.filtres.arrivee, sans.filtres.depart]).toEqual([null, null]);
  });

  it('rien de compris en plus : nc vide', () => {
    expect(rechercheDepuisComprehension(comprehension({ non_compris: '' }), 'chambre à Melen').nc).toBeNull();
  });
});
