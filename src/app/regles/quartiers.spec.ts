import { Quartier } from '../api/modeles';
import { ordreAlphabetique, quartiersPopulaires } from './quartiers';

function quartier(slug: string, name: string, mois: number, nuit: number, modif: Partial<Quartier> = {}): Quartier {
  return {
    slug,
    name,
    aliases: [],
    map: { x: 50, y: 50 },
    parent: null,
    neighbors: [],
    stats: { mois: { count: mois, median: null }, nuit: { count: nuit, median: null } },
    ...modif,
  };
}

describe('quartiersPopulaires', () => {
  it("les plus fournis d'abord, puis par nom", () => {
    const quartiers = [
      quartier('odza', 'Odza', 0, 0),
      quartier('essos', 'Essos', 4, 4),
      quartier('melen', 'Melen', 14, 2),
      quartier('obili', 'Obili', 9, 9, { parent: 'melen', stats: null }),
      quartier('bastos', 'Bastos', 3, 5),
    ];
    expect(quartiersPopulaires(quartiers).map((q) => q.slug)).toEqual(['melen', 'bastos', 'essos', 'odza']);
  });

  it('seulement les quartiers de la carte', () => {
    const quartiers = [quartier('melen', 'Melen', 1, 0), quartier('nkolbisson', 'Nkolbisson', 30, 0, { map: null })];
    expect(quartiersPopulaires(quartiers).map((q) => q.slug)).toEqual(['melen']);
  });

  it('à égalité, le nom en français : Étoa-Meki entre Essos et Melen', () => {
    const quartiers = [quartier('melen', 'Melen', 1, 0), quartier('etoa-meki', 'Étoa-Meki', 1, 0), quartier('essos', 'Essos', 1, 0)];
    expect(quartiersPopulaires(quartiers).map((q) => q.slug)).toEqual(['essos', 'etoa-meki', 'melen']);
  });

  it('8 au plus, ou le nombre demandé', () => {
    const quartiers = Array.from({ length: 12 }, (_, n) => quartier(`q${n}`, `Quartier ${n}`, n, 0));
    expect(quartiersPopulaires(quartiers).length).toBe(8);
    expect(quartiersPopulaires(quartiers)[0].slug).toBe('q11');
    expect(quartiersPopulaires(quartiers, 3).length).toBe(3);
  });

  it('ne modifie pas la liste reçue', () => {
    const quartiers = [quartier('odza', 'Odza', 0, 0), quartier('melen', 'Melen', 14, 2)];
    quartiersPopulaires(quartiers);
    expect(quartiers.map((q) => q.slug)).toEqual(['odza', 'melen']);
  });

  it('à égalité, sans localeCompare', () => {
    const compare = vi.spyOn(String.prototype, 'localeCompare');
    try {
      const quartiers = [quartier('melen', 'Melen', 1, 0), quartier('etoa-meki', 'Étoa-Meki', 1, 0), quartier('essos', 'Essos', 1, 0)];
      expect(quartiersPopulaires(quartiers).map((q) => q.slug)).toEqual(['essos', 'etoa-meki', 'melen']);
      expect(compare).not.toHaveBeenCalled();
    } finally {
      compare.mockRestore();
    }
  });
});

describe('ordreAlphabetique', () => {
  it('accents et majuscules ignorés', () => {
    expect(['Melen', 'étoa-Meki', 'Essos', 'Bastos', 'émana'].sort(ordreAlphabetique)).toEqual(['Bastos', 'émana', 'Essos', 'étoa-Meki', 'Melen']);
  });

  it("l'espace et le trait d'union avant les lettres, les chiffres un par un : l'ordre de localeCompare en français", () => {
    const noms = ['Mvogbi', 'Mvog-Ada', 'Quartier 2', 'Mvog Mbi', 'Ékounou', 'Mvog-Atangana Mballa', 'Ekoumdoum', 'Quartier 10'];
    expect([...noms].sort(ordreAlphabetique)).toEqual([...noms].sort((a, b) => a.localeCompare(b, 'fr')));
  });

  it("sans localeCompare : son premier appel construit un classement ICU qui coûte 10 ms pendant l'hydratation", () => {
    const compare = vi.spyOn(String.prototype, 'localeCompare');
    try {
      expect(ordreAlphabetique('Essos', 'Étoa-Meki')).toBeLessThan(0);
      expect(compare).not.toHaveBeenCalled();
    } finally {
      compare.mockRestore();
    }
  });
});
