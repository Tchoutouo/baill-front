import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const dossier = fileURLToPath(new URL('.', import.meta.url));
const paquet = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const declares = new Set([...Object.keys(paquet.dependencies ?? {}), ...Object.keys(paquet.devDependencies ?? {})]);

/** Le paquet d'un import : « @groupe/nom » ou « nom », sans le chemin qui suit. */
function paquetDe(chemin) {
  const parties = chemin.split('/');
  return chemin.startsWith('@') ? parties.slice(0, 2).join('/') : parties[0];
}

/** Les imports d'un script : « from '…' », « import('…') » et « import '…' ». */
function importsDe(source) {
  const motif = /\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm;
  return [...source.matchAll(motif)].map((m) => m[1] ?? m[2] ?? m[3]);
}

test('chaque paquet importé par les scripts est déclaré dans package.json, pas seulement installé par un autre', () => {
  const manquants = [];
  // Ce fichier-ci est laissé de côté : ses exemples ne sont pas des imports.
  const ici = basename(fileURLToPath(import.meta.url));
  for (const nom of readdirSync(dossier).filter((f) => f.endsWith('.mjs') && f !== ici)) {
    for (const chemin of importsDe(readFileSync(new URL(nom, import.meta.url), 'utf8'))) {
      if (chemin.startsWith('.') || chemin.startsWith('node:')) {
        continue;
      }
      if (!declares.has(paquetDe(chemin))) {
        manquants.push(`${nom} : ${paquetDe(chemin)}`);
      }
    }
  }
  assert.deepEqual(manquants, []);
});

test('les imports lus : statiques, dynamiques, avec ou sans groupe', () => {
  const source = "import { a } from '@groupe/paquet/sous';\nimport 'effet';\nconst b = await import('autre');\nimport x from './local.mjs';";
  assert.deepEqual(importsDe(source), ['@groupe/paquet/sous', 'effet', 'autre', './local.mjs']);
  assert.equal(paquetDe('@groupe/paquet/sous'), '@groupe/paquet');
  assert.equal(paquetDe('autre/chemin'), 'autre');
});
