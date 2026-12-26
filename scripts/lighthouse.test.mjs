import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INDICE_MIN, lireMesures, mediane, verdict } from './lighthouse.mjs';

/** Un passage : seuls la note, le LCP et l'indice de processeur comptent pour le verdict. */
function passage(note, lcp, indice) {
  return { note, lcp, fcp: 900, tbt: 300, cls: 0, si: 1500, indice };
}

test('la médiane : la valeur du milieu, ou la moyenne des deux du milieu', () => {
  assert.equal(mediane([95, 70, 90]), 90);
  assert.equal(mediane([4, 1, 3, 2]), 2.5);
});

test("les mesures d'un rapport, arrondies", () => {
  const lhr = {
    categories: { performance: { score: 0.914 } },
    audits: {
      'largest-contentful-paint': { numericValue: 1137.4 },
      'first-contentful-paint': { numericValue: 812.6 },
      'total-blocking-time': { numericValue: 377.5 },
      'cumulative-layout-shift': { numericValue: 0.0123 },
      'speed-index': { numericValue: 1610.2 },
    },
    environment: { benchmarkIndex: 1801.5 },
  };
  assert.deepEqual(lireMesures(lhr), { note: 91, lcp: 1137, fcp: 813, tbt: 378, cls: 0.012, si: 1610, indice: 1802 });
});

test('un rapport absent ou incomplet échoue : note 0, LCP infini, indice 0', () => {
  assert.deepEqual(lireMesures(undefined), {
    note: 0,
    lcp: Number.POSITIVE_INFINITY,
    fcp: Number.POSITIVE_INFINITY,
    tbt: Number.POSITIVE_INFINITY,
    cls: Number.POSITIVE_INFINITY,
    si: Number.POSITIVE_INFINITY,
    indice: 0,
  });
});

test("le bridage par défaut (×4) suppose un ordinateur haut de gamme : indice d'au moins 1500", () => {
  assert.equal(INDICE_MIN, 1500);
});

test('la médiane de trois passages valides ; ceux de la machine trop chargée sont écartés', () => {
  const v = verdict([passage(97, 1000, 1400), passage(88, 1300, 1600), passage(91, 1100, 1700), passage(92, 1200, 1800)]);
  assert.deepEqual(v, { complet: true, valides: 3, note: 91, lcp: 1200, bon: true });
});

test('trop lent : médiane sous 90, ou LCP médian à 2 500 ms ou plus', () => {
  assert.equal(verdict([passage(89, 1000, 1600), passage(95, 1000, 1600), passage(80, 1000, 1600)]).bon, false);
  assert.equal(verdict([passage(95, 2500, 1600), passage(95, 2600, 1600), passage(95, 1000, 1600)]).bon, false);
  assert.equal(verdict([passage(90, 2499, 1600), passage(95, 2400, 1600), passage(85, 3000, 1600)]).bon, true);
});

test('moins de trois passages valides : pas de verdict', () => {
  assert.deepEqual(verdict([passage(95, 1000, 1600), passage(95, 1000, 1499), passage(95, 1000, 1700)]), {
    complet: false,
    valides: 2,
    note: null,
    lcp: null,
    bon: false,
  });
});
