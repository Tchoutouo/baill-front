import { Filtres } from '../api/modeles';
import { etiquettes, lieuAnnonce, sansEtiquette, sansFiltre, titreRecherche } from './etiquettes';
import { FILTRES_VIDES, Recherche } from './filtres-url';

const NBSP = '\u00a0';
const FINE = '\u202f';

const noms = {
  nomQuartier: (slug: string) => ({ melen: 'Melen', obili: 'Obili' })[slug] ?? null,
  libelleEquipement: (code: string) => ({ forage: 'Forage', wifi: 'Wi-Fi' })[code] ?? null,
};

function recherche(filtres: Partial<Filtres>, autres: Partial<Recherche> = {}): Recherche {
  return { filtres: { ...FILTRES_VIDES, ...filtres }, q: null, nc: null, page: 1, ...autres };
}

describe('etiquettes', () => {
  it("les étiquettes, dans l'ordre, sans les valeurs inconnues", () => {
    const r = recherche(
      {
        periode: 'nuit',
        type: 'chambre',
        meuble: true,
        quartier: ['melen', 'inconnu'],
        min: 20000,
        max: 40000,
        equipements: ['forage', 'zzz'],
        arrivee: '2027-01-08',
        depart: '2027-01-11',
      },
      { nc: 'moderne' },
    );

    expect(etiquettes(r, noms, 'fr').map((e) => e.texte)).toEqual([
      'Chambre',
      'Meublé',
      'Melen',
      `20${FINE}000${NBSP}FCFA min`,
      `40${FINE}000${NBSP}FCFA max`,
      'Du 8 au 11 janv.',
      'Forage',
      `Pas compris${NBSP}: «${NBSP}moderne${NBSP}»`,
    ]);
  });

  it('chaque étiquette dit quel filtre elle porte', () => {
    const r = recherche({ meuble: false, quartier: ['melen', 'obili'], equipements: ['wifi'] });

    expect(etiquettes(r, noms, 'fr')).toEqual([
      { cle: 'meuble', valeur: '0', texte: 'Non meublé' },
      { cle: 'quartier', valeur: 'melen', texte: 'Melen' },
      { cle: 'quartier', valeur: 'obili', texte: 'Obili' },
      { cle: 'equipement', valeur: 'wifi', texte: 'Wi-Fi' },
    ]);
  });

  it('les dates seulement à la nuit, puisqu’elles ne comptent pas au mois', () => {
    const r = recherche({ periode: 'mois', arrivee: '2027-01-08', depart: '2027-01-11' });

    expect(etiquettes(r, noms, 'fr')).toEqual([]);
  });

  it('les montants suivent la langue', () => {
    expect(etiquettes(recherche({ max: 40000 }), noms, 'en')[0].texte).toBe(`40,000${NBSP}FCFA max`);
  });

  it('retirer un quartier ne retire que lui', () => {
    const r = recherche({ quartier: ['melen', 'obili'] }, { page: 3, q: 'chambre à Melen' });

    const apres = sansEtiquette(r, { cle: 'quartier', valeur: 'melen', texte: 'Melen' });

    expect(apres.filtres.quartier).toEqual(['obili']);
    expect(apres.page).toBe(1);
    expect(apres.q).toBe('chambre à Melen');
    expect(r.filtres.quartier).toEqual(['melen', 'obili']);
  });

  it('retirer les dates retire les deux', () => {
    const r = recherche({ periode: 'nuit', arrivee: '2027-01-08', depart: '2027-01-11' });

    const apres = sansEtiquette(r, { cle: 'dates', valeur: null, texte: 'Du 8 au 11 janv.' });

    expect(apres.filtres.arrivee).toBeNull();
    expect(apres.filtres.depart).toBeNull();
  });

  it('retirer un équipement, un prix ou la partie non comprise', () => {
    const r = recherche({ equipements: ['forage', 'wifi'], min: 20000, max: 40000, type: 'studio' }, { nc: 'moderne' });

    expect(sansEtiquette(r, { cle: 'equipement', valeur: 'wifi', texte: 'Wi-Fi' }).filtres.equipements).toEqual(['forage']);
    expect(sansEtiquette(r, { cle: 'min', valeur: '20000', texte: '' }).filtres).toEqual({ ...r.filtres, min: null });
    expect(sansEtiquette(r, { cle: 'max', valeur: '40000', texte: '' }).filtres).toEqual({ ...r.filtres, max: null });
    expect(sansEtiquette(r, { cle: 'type', valeur: 'studio', texte: '' }).filtres.type).toBeNull();
    const sansNc = sansEtiquette(r, { cle: 'nc', valeur: null, texte: '' });
    expect(sansNc.nc).toBeNull();
    expect(sansNc.filtres).toEqual(r.filtres);
  });

  it('retirer tout un filtre de la recherche vide (« Sans… »)', () => {
    const r = recherche({ quartier: ['melen', 'obili'], equipements: ['forage', 'wifi'], meuble: true }, { page: 2 });

    expect(sansFiltre(r, 'quartier').filtres.quartier).toEqual([]);
    expect(sansFiltre(r, 'equipements').filtres.equipements).toEqual([]);
    expect(sansFiltre(r, 'meuble').filtres.meuble).toBeNull();
    expect(sansFiltre(r, 'quartier').page).toBe(1);
  });

  it('titre', () => {
    expect(titreRecherche(recherche({ periode: 'nuit', quartier: ['melen'] }), noms.nomQuartier, 'Yaoundé')).toBe('Meublés à la nuit à Melen');
    expect(titreRecherche(recherche({ periode: 'mois' }), noms.nomQuartier, 'Yaoundé')).toBe('Logements au mois à Yaoundé');
  });

  it('titre : un seul quartier connu, sinon la ville', () => {
    expect(titreRecherche(recherche({ quartier: ['melen', 'inconnu'] }), noms.nomQuartier, 'Yaoundé')).toBe('Logements au mois à Melen');
    expect(titreRecherche(recherche({ quartier: ['melen', 'obili'] }), noms.nomQuartier, 'Yaoundé')).toBe('Logements au mois à Yaoundé');
    expect(titreRecherche(recherche({ quartier: ['inconnu'] }), noms.nomQuartier, 'Yaoundé')).toBe('Logements au mois à Yaoundé');
  });

  it('titre : la ville de la recherche', () => {
    expect(titreRecherche(recherche({ ville: 'douala' }), noms.nomQuartier, 'Douala')).toBe('Logements au mois à Douala');
    expect(titreRecherche(recherche({ ville: 'douala', periode: 'nuit' }), noms.nomQuartier, 'Douala')).toBe('Meublés à la nuit à Douala');
  });
});

describe('lieuAnnonce', () => {
  const noms = {
    nomQuartier: (ville: string, slug: string) => (ville === 'douala' && slug === 'akwa' ? 'Akwa' : null),
    nomVille: (slug: string) => (slug === 'douala' ? 'Douala' : slug),
  };

  it('« Quartier, Ville » : le nom tapé passe avant la liste ; sans liste, le slug ; sans quartier, la ville', () => {
    expect(lieuAnnonce({ ville: 'douala', quartier: 'akwa', quartier_propose: null }, noms)).toBe('Akwa, Douala');
    expect(lieuAnnonce({ ville: 'douala', quartier: null, quartier_propose: 'Bonamoussadi' }, noms)).toBe('Bonamoussadi, Douala');
    expect(lieuAnnonce({ ville: 'douala', quartier: 'deido', quartier_propose: null }, noms)).toBe('deido, Douala');
    expect(lieuAnnonce({ ville: 'douala', quartier: null, quartier_propose: null }, noms)).toBe('Douala');
  });
});
