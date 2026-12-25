import { nombre, prix } from './prix';

describe('prix', () => {
  it('en français : espace fine entre les milliers, espace insécable avant FCFA', () => {
    expect(prix(25000, 'fr')).toBe('25\u202f000\u00a0FCFA');
    expect(prix(0, 'fr')).toBe('0\u00a0FCFA');
  });

  it('en anglais : une virgule entre les milliers', () => {
    expect(prix(25000, 'en')).toBe('25,000\u00a0FCFA');
  });

  it("arrondi à l'unité", () => {
    expect(prix(1234567.6, 'fr')).toBe('1\u202f234\u202f568\u00a0FCFA');
  });

  it('nombre, sans FCFA', () => {
    expect(nombre(30000, 'fr')).toBe('30\u202f000');
    expect(nombre(30000, 'en')).toBe('30,000');
  });
});
