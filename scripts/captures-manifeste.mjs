// Les deux captures du manifeste (public/captures/accueil.png et fiche.png), en 390 × 844 à la densité 2 (780 × 1688).
//
// Elles sont prises sur les annonces de démonstration, jamais sur des données réelles : l'API des parcours
// (127.0.0.1:8012, base baill_e2e remise à neuf par e2e/remettre-base.mjs, voir e2e/playwright.config.ts) doit
// tourner, et le front construit pour elle (npx ng build --configuration e2e). Le script sert ce build sur
// 127.0.0.1:4300, l'adresse que l'API des parcours accepte, puis l'arrête.
//
//   npx ng build --configuration e2e && node scripts/captures-manifeste.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const API = 'http://127.0.0.1:8012/api/v1';
const SITE = 'http://127.0.0.1:4300';
const SERVEUR = fileURLToPath(new URL('../dist/e2e/server/server.mjs', import.meta.url));
const DOSSIER = fileURLToPath(new URL('../public/captures/', import.meta.url));

async function repond(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(3000) })).ok;
  } catch {
    return false;
  }
}

async function attendre(url, secondes) {
  for (let i = 0; i < secondes * 4; i++) {
    if (await repond(url)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

if (!(await repond(`${API}/sante`))) {
  console.error(
    "L'API des parcours ne répond pas sur 127.0.0.1:8012. Lancez-la avec ses annonces de démonstration " +
      '(e2e/remettre-base.mjs, puis « php artisan serve --port=8012 » avec DB_DATABASE=baill_e2e, comme dans ' +
      'e2e/playwright.config.ts), puis relancez ce script.',
  );
  process.exit(1);
}
if (!existsSync(SERVEUR)) {
  console.error('Le build « e2e » manque : npx ng build --configuration e2e, puis relancez ce script.');
  process.exit(1);
}
if (await repond(`${SITE}/robots.txt`)) {
  console.error('Le port 4300 est déjà pris : arrêtez ce qui le sert (un parcours en cours ?), puis relancez ce script.');
  process.exit(1);
}

const front = spawn(process.execPath, [SERVEUR], {
  env: { ...process.env, PORT: '4300', API_URL_INTERNE: 'http://127.0.0.1:8012' },
  stdio: ['ignore', 'ignore', 'inherit'],
});
let navigateur;
try {
  if (!(await attendre(`${SITE}/robots.txt`, 30))) {
    throw new Error("Le front ne répond pas sur 127.0.0.1:4300 après 30 s.");
  }
  // Le navigateur en français : les champs de date affichent « jj/mm/aaaa ».
  navigateur = await chromium.launch({ args: ['--lang=fr-FR'], env: { ...process.env, LANG: 'fr_FR.UTF-8', LANGUAGE: 'fr' } });
  const contexte = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Africa/Douala',
  });
  // La carte « Installer BailleurNet » masquée : la capture montre l'application, pas l'invitation à l'installer.
  await contexte.addInitScript(() => localStorage.setItem('bn.installer', JSON.stringify({ masqueeLe: new Date().toISOString() })));
  const page = await contexte.newPage();
  mkdirSync(DOSSIER, { recursive: true });

  // La page prête : le réseau au repos, les polices et les images visibles chargées (ou en erreur), 15 s au plus.
  const prete = async () => {
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => console.warn('Réseau encore actif après 15 s.'));
    await page.evaluate(async () => {
      const images = [...document.images].filter((i) => !i.complete);
      const chargees = Promise.all(images.map((i) => new Promise((r) => ['load', 'error'].forEach((e) => i.addEventListener(e, r, { once: true })))));
      await Promise.race([Promise.all([document.fonts.ready, chargees]), new Promise((r) => setTimeout(r, 15_000))]);
    });
  };

  await page.goto(`${SITE}/`);
  await prete();
  await page.screenshot({ path: `${DOSSIER}accueil.png` });

  // La première annonce de l'accueil.
  const lien = page.locator('a[href^="/annonce/"]').first();
  const adresse = await lien.getAttribute('href');
  if (!adresse) {
    throw new Error("L'accueil ne montre aucune annonce : les annonces de démonstration sont-elles là ?");
  }
  await page.goto(`${SITE}${adresse}`);
  await prete();
  await page.screenshot({ path: `${DOSSIER}fiche.png` });
  console.log(`Captures écrites : public/captures/accueil.png et fiche.png (${adresse}).`);
} finally {
  await navigateur?.close();
  front.kill('SIGTERM');
}
