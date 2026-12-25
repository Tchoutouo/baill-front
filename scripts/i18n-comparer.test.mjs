import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparerTraductions } from './i18n-comparer.mjs';

test('signale les manquants et les périmés', () => {
  assert.deepEqual(comparerTraductions({ a: 'A', b: 'B' }, { b: 'B', c: 'C' }), { manquants: ['a'], perimes: ['c'] });
});

test('rien à signaler', () => {
  assert.deepEqual(comparerTraductions({ a: 'A' }, { a: 'X' }), { manquants: [], perimes: [] });
});

test('les listes sont triées', () => {
  assert.deepEqual(comparerTraductions({ 'z.b': '', 'a.b': '' }, { 'y.c': '', 'b.c': '' }), {
    manquants: ['a.b', 'z.b'],
    perimes: ['b.c', 'y.c'],
  });
});
