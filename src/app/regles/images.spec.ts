import { plusGrande, plusPetite, srcset } from './images';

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
});
