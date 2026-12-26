import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHIER_ETAT, numeroAleatoire } from './outils';

/** La base des parcours, écrite ici et jamais lue de l'environnement. */
const BASE = 'baill_e2e';
const BACK = join(__dirname, '../../baill-back');

/**
 * Le super admin du lancement, à un numéro et avec un mot de passe tirés au hasard, écrits dans e2e/.etat.json
 * (ignoré par git, jamais affiché). La base vient d'être remise à neuf par remettre-base.mjs, avant le démarrage
 * de l'API (voir playwright.config.ts).
 */
export default function globalSetup(): void {
  const numero = numeroAleatoire();
  const motDePasse = randomBytes(12).toString('base64url');
  execFileSync('php', ['artisan', 'bailleurnet:super-admin', '--prenom=Admin', '--nom=Parcours'], {
    cwd: BACK,
    env: {
      ...process.env,
      DB_DATABASE: BASE,
      SUPER_ADMIN_PHONE: numero,
      SUPER_ADMIN_PASSWORD: motDePasse,
      QUEUE_CONNECTION: 'sync',
      LOG_CHANNEL: 'single',
      SMS_DRIVER: 'log',
      ANTHROPIC_API_KEY: '',
      CACHE_DRIVER: 'database',
    },
    encoding: 'utf8',
  });
  writeFileSync(FICHIER_ETAT, JSON.stringify({ superAdmin: numero, motDePasse }), { mode: 0o600 });
  // Un fichier laissé par un lancement précédent garde ses droits : lisible par son seul propriétaire.
  chmodSync(FICHIER_ETAT, 0o600);
}
