// Les icônes de l'app, dessinées depuis scripts/icone.svg avec le Chromium de Playwright.
// Lancer : npm run icones (une fois « npx playwright install chromium » fait).
import { chromium } from '@playwright/test';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const svg = await readFile(new URL('./icone.svg', import.meta.url), 'utf8');
const dossier = new URL('../public/icons/', import.meta.url);
const icones = [
  { fichier: 'icon-48.png', taille: 48, masquable: false },
  { fichier: 'icon-192.png', taille: 192, masquable: false },
  { fichier: 'icon-512.png', taille: 512, masquable: false },
  // Le vert remplit tout : Android découpe l'icône masquable, et l'iPhone remplit de noir la transparence de l'apple-touch-icon.
  { fichier: 'icon-maskable-512.png', taille: 512, masquable: true },
  { fichier: 'apple-touch-icon.png', taille: 180, masquable: true },
];

await mkdir(dossier, { recursive: true });
const navigateur = await chromium.launch();
try {
  const page = await navigateur.newPage();
  for (const { fichier, taille, masquable } of icones) {
    await page.setViewportSize({ width: taille, height: taille });
    await page.setContent(`<!doctype html><style>html,body{margin:0}svg{display:block;width:${taille}px;height:${taille}px}</style>${svg}`);
    const dessin = page.locator('svg').first();
    if (masquable) {
      await dessin.evaluate((e) => e.classList.add('masquable'));
    }
    await dessin.screenshot({ path: fileURLToPath(new URL(fichier, dossier)), omitBackground: true });
    console.log(`public/icons/${fichier} (${taille} px)`);
  }
} finally {
  await navigateur.close();
}

// Les navigateurs lisent un PNG sous le nom favicon.ico.
await copyFile(new URL('icon-48.png', dossier), new URL('../public/favicon.ico', import.meta.url));
console.log('public/favicon.ico (48 px)');
