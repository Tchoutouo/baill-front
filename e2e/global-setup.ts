import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHIER_ETAT, numeroAleatoire } from './outils';

/** La base des parcours, écrite ici et jamais lue de l'environnement. */
const BASE = 'baill_e2e';
const BACK = join(__dirname, '../../baill-back');

/**
 * Le super admin du lancement, à un numéro tiré au hasard, écrit dans e2e/.etat.json. La base vient d'être remise
 * à neuf par remettre-base.mjs, avant le démarrage de l'API (voir playwright.config.ts).
 */
export default function globalSetup(): void {
  const numero = numeroAleatoire();
  execFileSync('php', ['artisan', 'bailleurnet:super-admin', '--prenom=Admin', '--nom=Parcours'], {
    cwd: BACK,
    env: {
      ...process.env,
      DB_DATABASE: BASE,
      SUPER_ADMIN_PHONE: numero,
      QUEUE_CONNECTION: 'sync',
      LOG_CHANNEL: 'single',
      SMS_DRIVER: 'log',
      ANTHROPIC_API_KEY: '',
      CACHE_DRIVER: 'database',
    },
    encoding: 'utf8',
  });
  writeFileSync(FICHIER_ETAT, JSON.stringify({ superAdmin: numero }));
}
