import { defineConfig, devices } from '@playwright/test';
import { join } from 'node:path';

/**
 * Les parcours de bout en bout. Une API d'essai sur le port 8012, avec sa propre base (baill_e2e, remise à neuf
 * à chaque lancement par remettre-base.mjs avant que l'API démarre), et le front construit pour elle
 * (configuration « e2e ») sur le port 4300. Une seule base : un seul worker.
 */
const BACK = join(__dirname, '../../baill-back');
const FRONT = join(__dirname, '..');
const REMETTRE_BASE = JSON.stringify(join(__dirname, 'remettre-base.mjs'));

export default defineConfig({
  testDir: '.',
  globalSetup: './global-setup.ts',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env['CI'],
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4300',
    locale: 'fr-FR',
    timezoneId: 'Africa/Douala',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      // La base d'abord : l'API, son cache dans la base, ne répond qu'une fois les tables créées.
      // --no-reload : le serveur reçoit les variables ci-dessous au lieu de relire le .env du back.
      command: `node ${REMETTRE_BASE} && exec php artisan serve --no-reload --host=127.0.0.1 --port=8012`,
      cwd: BACK,
      env: {
        DB_DATABASE: 'baill_e2e',
        APP_URL: 'http://127.0.0.1:8012',
        FRONTEND_URL: 'http://127.0.0.1:4300',
        QUEUE_CONNECTION: 'sync',
        LOG_CHANNEL: 'single',
        SMS_DRIVER: 'log',
        ANTHROPIC_API_KEY: '',
        // L'aide à la publication et la note vocale avec les pilotes de test : réponses fixes, aucun appel payant.
        OPENAI_API_KEY: '',
        PUBLICATION_IA_PILOTE: 'faux',
        TRANSCRIPTION_PILOTE: 'faux',
        SESSION_SECURE_COOKIE: 'false',
        PHP_CLI_SERVER_WORKERS: '4',
        // Le cache (et donc les compteurs des limites) dans baill_e2e, pas dans les fichiers partagés avec l'API locale.
        CACHE_DRIVER: 'database',
      },
      url: 'http://127.0.0.1:8012/api/v1/sante',
      reuseExistingServer: false,
      timeout: 180_000,
      // Avec plusieurs workers, « artisan serve » met le serveur PHP dans son propre groupe de processus et ne
      // l'arrête que sur un signal qu'il peut intercepter : un SIGKILL le laisserait tourner, et Playwright attendrait.
      gracefulShutdown: { signal: 'SIGTERM', timeout: 20_000 },
    },
    {
      command: 'npx ng build --configuration e2e && exec node dist/e2e/server/server.mjs',
      cwd: FRONT,
      env: { PORT: '4300', API_URL_INTERNE: 'http://127.0.0.1:8012' },
      url: 'http://127.0.0.1:4300/robots.txt',
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
