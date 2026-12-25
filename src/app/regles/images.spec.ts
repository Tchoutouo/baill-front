import { dimensionsCibles, plusGrande, plusPetite, srcset } from './images';

describe('images', () => {
  it('srcset, de la plus petite à la plus grande', () => {
    expect(srcset([{ w: 400, url: 'a' }, { w: 800, url: 'b' }])).toBe('a 400w, b 800w');
    expect(srcset([{ w: 800, url: 'b' }, { w: 400, url: 'a' }])).toBe('a 400w, b 800w');
    expect(srcset([])).toBe('');
  });

  it('la plus grande, pour les aperçus de partage, et la plus petite', () => {
    expect(plusGrande([{ w: 400, url: 'a' }, { w: 1600, url: 'c' }])).toBe('c');
    expect(plusPetite([{ w: 1600, url: 'c' }, { w: 400, url: 'a' }])).toBe('a');
    expect(plusGrande([])).toBeNull();
    expect(plusPetite([])).toBeNull();
  });

  it('dimensions de la photo réduite : 1600 px de large au plus, proportions gardées', () => {
    expect(dimensionsCibles(4000, 3000)).toEqual({ largeur: 1600, hauteur: 1200 });
    expect(dimensionsCibles(1200, 900)).toEqual({ largeur: 1200, hauteur: 900 });
    expect(dimensionsCibles(3024, 4032)).toEqual({ largeur: 1600, hauteur: 2133 });
    expect(dimensionsCibles(400, 300)).toEqual({ largeur: 400, hauteur: 300 });
    expect(dimensionsCibles(2000, 1000, 1000)).toEqual({ largeur: 1000, hauteur: 500 });
  });

  it('trop petite sous 400 px de large', () => {
    expect(dimensionsCibles(399, 300)).toBeNull();
    expect(dimensionsCibles(0, 0)).toBeNull();
  });
});
