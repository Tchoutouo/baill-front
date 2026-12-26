import { chromium, type Response } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ADRESSE, expect, test } from './outils';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'telephone', 'La performance se mesure sur téléphone.');
});

test("200 000 octets de JavaScript au plus sur l'accueil", async ({ page }) => {
  // Contexte neuf, donc sans cache ; pas de service worker dans le build « e2e ».
  const scripts: Response[] = [];
  page.on('response', (r) => {
    if (new URL(r.url()).pathname.endsWith('.js')) {
      scripts.push(r);
    }
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  let total = 0;
  for (const r of scripts) {
    total += (await r.request().sizes()).responseBodySize;
  }
  expect(total).toBeLessThanOrEqual(200_000);
});

test('Lighthouse : 90 et LCP sous 2,5 s', async ({ page }) => {
  // Trois passages valides par page, et jusqu'à dix si la machine est trop chargée (scripts/lighthouse.mjs).
  test.setTimeout(660_000);
  await page.goto('/recherche?periode=mois');
  const fiche = await page.locator('bn-carte-annonce a.lien').first().getAttribute('href');
  expect(fiche).toBeTruthy();
  const adresses = [`${ADRESSE}/`, `${ADRESSE}/recherche?periode=mois`, `${ADRESSE}${fiche}`];

  // Lighthouse charge ces pages sans filtre : elles ne doivent rien demander hors du front et de l'API locaux.
  const exterieures: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith('http') && !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      exterieures.push(r.url());
    }
  });
  for (const adresse of adresses) {
    await page.goto(adresse, { waitUntil: 'networkidle' });
  }
  expect(exterieures).toEqual([]);

  execFileSync(process.execPath, ['scripts/lighthouse.mjs', ...adresses], {
    cwd: join(__dirname, '..'),
    env: { ...process.env, CHROME_PATH: chromium.executablePath() },
    stdio: 'inherit',
    timeout: 600_000,
  });
});
