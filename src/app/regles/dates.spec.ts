import { anciennete, dateCourte, dateLongue, datesLongues, ilYA, joursEntre, jourYaounde, plageDates } from './dates';

// 9 h à Yaoundé. Les tests tournent sur des postes réglés sur d'autres fuseaux (le Vietnam, par exemple) :
// chaque résultat doit rester celui du calendrier de Yaoundé.
const MAINTENANT = new Date('2027-01-08T09:00:00+01:00');

describe('jourYaounde et joursEntre', () => {
  it("le jour du calendrier de Yaoundé, quel que soit le fuseau de l'instant", () => {
    expect(jourYaounde(new Date('2027-01-07T23:30:00Z'))).toBe('2027-01-08');
    expect(jourYaounde(new Date('2027-01-08T00:30:00+07:00'))).toBe('2027-01-07');
  });

  it('les jours de calendrier entre deux dates', () => {
    expect(joursEntre('2027-01-08', '2027-01-11')).toBe(3);
    expect(joursEntre('2027-01-11', '2027-01-08')).toBe(-3);
    expect(joursEntre('2027-02-27', '2027-03-01')).toBe(2);
  });
});

describe('ilYA', () => {
  it('en jours', () => {
    expect(ilYA('2027-01-05T10:00:00+01:00', MAINTENANT, 'fr')).toBe('il y a 3 jours');
    expect(ilYA('2027-01-05T10:00:00+01:00', MAINTENANT, 'en')).toBe('3 days ago');
  });

  it("aujourd'hui et hier, au calendrier de Yaoundé", () => {
    expect(ilYA('2027-01-08T08:00:00+01:00', MAINTENANT, 'fr')).toBe('aujourd\u2019hui');
    expect(ilYA('2027-01-07T23:30:00+01:00', new Date('2027-01-08T00:30:00+01:00'), 'fr')).toBe('hier');
    // 23 h 30 en UTC, c'est déjà le 8 à Yaoundé.
    expect(ilYA('2027-01-07T23:30:00Z', MAINTENANT, 'fr')).toBe('aujourd\u2019hui');
  });

  it('en semaines, puis en mois, puis en années', () => {
    expect(ilYA('2026-12-29T10:00:00+01:00', MAINTENANT, 'fr')).toBe('la semaine dernière');
    expect(ilYA('2026-11-24T10:00:00+01:00', MAINTENANT, 'fr')).toBe('le mois dernier');
    expect(ilYA('2024-11-01T10:00:00+01:00', MAINTENANT, 'fr')).toBe('il y a 2 ans');
  });

  it("une date un peu en avance (horloge du téléphone) reste « aujourd'hui »", () => {
    expect(ilYA('2027-01-08T09:05:00+01:00', MAINTENANT, 'fr')).toBe('aujourd’hui');
  });

  it('chaque forme, en français et en anglais', () => {
    const formes: [string, string, string][] = [
      ['2027-01-08T08:00:00+01:00', 'aujourd’hui', 'today'],
      ['2027-01-07T10:00:00+01:00', 'hier', 'yesterday'],
      ['2027-01-02T10:00:00+01:00', 'il y a 6 jours', '6 days ago'],
      ['2027-01-01T10:00:00+01:00', 'la semaine dernière', 'last week'],
      ['2026-12-25T10:00:00+01:00', 'il y a 2 semaines', '2 weeks ago'],
      ['2026-12-10T10:00:00+01:00', 'il y a 4 semaines', '4 weeks ago'],
      ['2026-12-09T10:00:00+01:00', 'le mois dernier', 'last month'],
      ['2026-11-01T10:00:00+01:00', 'il y a 2 mois', '2 months ago'],
      ['2026-01-09T10:00:00+01:00', 'il y a 12 mois', '12 months ago'],
      ['2026-01-08T10:00:00+01:00', 'l’année dernière', 'last year'],
      ['2024-11-01T10:00:00+01:00', 'il y a 2 ans', '2 years ago'],
    ];
    for (const [quand, fr, en] of formes) {
      expect(ilYA(quand, MAINTENANT, 'fr')).toBe(fr);
      expect(ilYA(quand, MAINTENANT, 'en')).toBe(en);
    }
  });

  it("sans Intl.RelativeTimeFormat : sa première construction coûte 15 ms pendant l'hydratation de la fiche", () => {
    const construit = vi.spyOn(Intl, 'RelativeTimeFormat');
    try {
      expect(ilYA('2027-01-05T10:00:00+01:00', MAINTENANT, 'fr')).toBe('il y a 3 jours');
      expect(construit).not.toHaveBeenCalled();
    } finally {
      construit.mockRestore();
    }
  });
});

describe('dateCourte', () => {
  it('jour de la semaine, jour et mois, première lettre en majuscule', () => {
    expect(dateCourte('2027-01-08', 'fr')).toBe('Ven. 8 janv.');
    expect(dateCourte('2027-01-08', 'en')).toBe('Fri 8 Jan');
  });

  it("un instant donne son jour à Yaoundé", () => {
    expect(dateCourte('2027-01-07T23:30:00Z', 'fr')).toBe('Ven. 8 janv.');
  });
});

describe('dateLongue', () => {
  it('jour, mois en toutes lettres et année, au calendrier de Yaoundé', () => {
    expect(dateLongue('2026-12-20T09:00:00+01:00', 'fr')).toBe('20 décembre 2026');
    expect(dateLongue('2026-12-20T09:00:00+01:00', 'en')).toBe('20 December 2026');
    // 23 h 30 à Greenwich, déjà le lendemain à Yaoundé.
    expect(dateLongue('2026-12-31T23:30:00Z', 'fr')).toBe('1 janvier 2027');
  });
});

describe('plageDates', () => {
  it('dans le même mois', () => {
    expect(plageDates('2027-01-08', '2027-01-11', 'fr')).toBe('Du 8 au 11 janv.');
    expect(plageDates('2027-01-08', '2027-01-11', 'en')).toBe('8\u201311 Jan');
  });

  it('sur deux mois, ou deux années', () => {
    expect(plageDates('2027-01-30', '2027-02-02', 'fr')).toBe('Du 30 janv. au 2 févr.');
    expect(plageDates('2027-01-30', '2027-02-02', 'en')).toBe('30 Jan \u2013 2 Feb');
    expect(plageDates('2026-12-30', '2027-01-02', 'fr')).toBe('Du 30 déc. au 2 janv.');
  });
});

describe('datesLongues', () => {
  it('dans le même mois', () => {
    expect(datesLongues('2027-01-08', '2027-01-11', 'fr')).toBe('du 8 au 11 janvier');
    expect(datesLongues('2027-01-08', '2027-01-11', 'en')).toBe('from 8 to 11 January');
  });

  it('sur deux mois', () => {
    expect(datesLongues('2027-01-30', '2027-02-02', 'fr')).toBe('du 30 janvier au 2 février');
    expect(datesLongues('2027-01-30', '2027-02-02', 'en')).toBe('from 30 January to 2 February');
  });
});

describe('anciennete', () => {
  it('en mois entiers, puis en années entières à partir de 12 mois', () => {
    expect(anciennete('2026-03-10', MAINTENANT)).toEqual({ unite: 'mois', n: 9 });
    expect(anciennete('2027-01-01', MAINTENANT)).toEqual({ unite: 'mois', n: 0 });
    expect(anciennete('2026-01-08', MAINTENANT)).toEqual({ unite: 'ans', n: 1 });
    expect(anciennete('2024-12-01', MAINTENANT)).toEqual({ unite: 'ans', n: 2 });
  });

  it('depuis un instant, au calendrier de Yaoundé', () => {
    expect(anciennete('2026-03-10T08:00:00+01:00', MAINTENANT)).toEqual({ unite: 'mois', n: 9 });
    // Le 9 mars à 23 h 30 en UTC, c'est déjà le 10 à Yaoundé : 9 mois pleins le 8 janvier, pas 10.
    expect(anciennete('2026-03-09T23:30:00Z', MAINTENANT)).toEqual({ unite: 'mois', n: 9 });
  });
});
