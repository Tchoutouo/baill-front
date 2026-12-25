import { urlAutreLangue } from './langue';

describe('urlAutreLangue', () => {
  it("depuis le français : /en devant l'adresse", () => {
    expect(urlAutreLangue('/annonce/BN-1234?x=1', 'fr')).toBe('/en/annonce/BN-1234?x=1');
    expect(urlAutreLangue('/', 'fr')).toBe('/en/');
  });

  it("depuis l'anglais : l'adresse seule", () => {
    expect(urlAutreLangue('/recherche?periode=nuit', 'en')).toBe('/recherche?periode=nuit');
    expect(urlAutreLangue('/', 'en')).toBe('/');
  });
});
