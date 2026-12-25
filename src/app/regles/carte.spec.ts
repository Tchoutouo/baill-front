import { CADRE_ETROIT, CADRE_LARGE, cadreMiniCarte, largeurPastille, textePastille } from './carte';

const FINE = '\u202f';

describe('carte', () => {
  it('les deux cadres montrent les 13 quartiers', () => {
    expect(CADRE_LARGE).toBe('115 -7 450 575');
    expect(CADRE_ETROIT).toBe('110 70 460 410');
  });

  it("la largeur d'une pastille suit son texte, plus large quand elle est choisie", () => {
    expect(largeurPastille(`38${FINE}000`, false)).toBe(60);
    expect(largeurPastille(`38${FINE}000`, true)).toBe(72);
    expect(largeurPastille('3', false)).toBe(36);
  });

  it("le texte d'une pastille : la médiane, sinon le nombre d'annonces, sinon rien", () => {
    expect(textePastille({ count: 14, median: 38000 }, 'fr')).toEqual({ texte: `38${FINE}000`, genre: 'prix' });
    expect(textePastille({ count: 3, median: null }, 'fr')).toEqual({ texte: '3', genre: 'nombre' });
    expect(textePastille({ count: 0, median: null }, 'fr')).toBeNull();
    expect(textePastille(null, 'fr')).toBeNull();
    expect(textePastille(undefined, 'fr')).toBeNull();
  });

  it('en anglais, le séparateur des milliers anglais', () => {
    expect(textePastille({ count: 14, median: 38000 }, 'en')).toEqual({ texte: '38,000', genre: 'prix' });
  });

  it('le cadre de la mini-carte est centré sur le quartier', () => {
    expect(cadreMiniCarte(180, 304)).toBe('60 247 300 92');
  });
});
