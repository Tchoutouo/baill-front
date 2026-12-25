import { apiInterne, carteOrigines } from './config';

describe('config', () => {
  it("apiInterne : l'adresse interne quand elle est donnée", () => {
    expect(apiInterne({ API_URL_INTERNE: 'http://web' }, 'https://api.bailleurnet.com/api/v1')).toBe('http://web/api/v1');
    expect(apiInterne({ API_URL_INTERNE: 'http://web/' }, 'https://api.bailleurnet.com/api/v1')).toBe('http://web/api/v1');
  });

  it("apiInterne : l'adresse publique sinon", () => {
    expect(apiInterne({}, 'https://api.bailleurnet.com/api/v1')).toBe('https://api.bailleurnet.com/api/v1');
    expect(apiInterne({ API_URL_INTERNE: '' }, 'https://api.bailleurnet.com/api/v1')).toBe('https://api.bailleurnet.com/api/v1');
  });

  it("carteOrigines : de l'origine interne vers l'origine publique", () => {
    expect(carteOrigines('http://web/api/v1', 'https://api.bailleurnet.com/api/v1')).toEqual({ 'http://web': 'https://api.bailleurnet.com' });
  });

  it('carteOrigines : rien quand les origines sont les mêmes', () => {
    expect(carteOrigines('http://127.0.0.1:8010/api/v1', 'http://127.0.0.1:8010/api/v1')).toEqual({});
  });
});
