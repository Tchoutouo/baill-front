import { calculerEntree, calculerSejour, coutNuits, nuitsEntre } from './calcul';

// Les mêmes valeurs que les tests de CalculPrix dans le back.
describe('calculerEntree', () => {
  it("avance, caution et commission d'agent", () => {
    expect(calculerEntree(25000, 2, 1, 25000)).toEqual({ avance: 50000, caution: 25000, commission: 25000, total: 100000 });
  });

  it('sans commission', () => {
    expect(calculerEntree(40000, 3, 1, null)).toEqual({ avance: 120000, caution: 40000, commission: 0, total: 160000 });
  });
});

describe('coutNuits', () => {
  it('à la nuit, sans prix à la semaine', () => {
    expect(coutNuits(3, 15000, null)).toBe(45000);
  });

  it('les semaines pleines au prix de la semaine, le reste plafonné à une semaine', () => {
    expect(coutNuits(8, 15000, 90000)).toBe(105000);
    expect(coutNuits(14, 15000, 90000)).toBe(180000);
    expect(coutNuits(6, 15000, 80000)).toBe(80000);
  });
});

describe('nuitsEntre', () => {
  it("les nuits entre l'arrivée et le départ", () => {
    expect(nuitsEntre('2027-01-08', '2027-01-11')).toBe(3);
  });
});

describe('calculerSejour', () => {
  it('nuits, coût, caution et total', () => {
    expect(calculerSejour(15000, null, 10000, '2027-01-08', '2027-01-11')).toEqual({ nuits: 3, coutNuits: 45000, caution: 10000, total: 55000 });
  });

  it('90 nuits au plus', () => {
    expect(calculerSejour(15000, null, null, '2027-01-01', '2027-04-01')?.nuits).toBe(90);
    expect(calculerSejour(15000, null, null, '2027-01-01', '2027-04-02')).toBeNull();
  });

  it("rien si le départ n'est pas après l'arrivée, ou si une date ne se lit pas", () => {
    expect(calculerSejour(15000, null, null, '2027-01-11', '2027-01-08')).toBeNull();
    expect(calculerSejour(15000, null, null, '2027-01-08', '2027-01-08')).toBeNull();
    expect(calculerSejour(15000, null, null, 'demain', '2027-01-08')).toBeNull();
  });
});
