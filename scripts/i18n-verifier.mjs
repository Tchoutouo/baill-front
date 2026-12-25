// Après « ng extract-i18n » : chaque texte de src/locale/messages.json doit avoir sa traduction dans messages.en.json,
// et messages.en.json ne doit rien garder d'un texte disparu. Sort en code 1 sinon.
import { readFileSync } from 'node:fs';
import { comparerTraductions } from './i18n-comparer.mjs';

function traductions(nom) {
  try {
    return JSON.parse(readFileSync(new URL(`../src/locale/${nom}`, import.meta.url), 'utf8')).translations ?? {};
  } catch (erreur) {
    if (erreur.code === 'ENOENT') return {};
    throw erreur;
  }
}

const { manquants, perimes } = comparerTraductions(traductions('messages.json'), traductions('messages.en.json'));
if (manquants.length) console.log(`À traduire dans src/locale/messages.en.json (${manquants.length}) :\n  ${manquants.join('\n  ')}`);
if (perimes.length) console.log(`À retirer de src/locale/messages.en.json (${perimes.length}) :\n  ${perimes.join('\n  ')}`);
if (manquants.length || perimes.length) process.exit(1);
console.log('Traductions complètes.');
