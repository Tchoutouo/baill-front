import { type Browser, type BrowserContext, type Page, expect, test as base } from '@playwright/test';
import { closeSync, fstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';

export const ADRESSE = 'http://127.0.0.1:4300';
/** Le numéro du super admin du lancement, écrit par global-setup.ts. */
export const FICHIER_ETAT = join(__dirname, '.etat.json');
const JOURNAL = join(__dirname, '../../baill-back/storage/logs/laravel.log');

/** Seuls le front et l'API locaux répondent : toute autre adresse est coupée (wa.me est servi par le parcours lui-même). */
export async function bloquerExterieur(contexte: BrowserContext): Promise<void> {
  await contexte.route(
    (url) => !['127.0.0.1', 'localhost'].includes(url.hostname),
    (route) => route.abort(),
  );
}

export const test = base.extend<{ sansExterieur: void }>({
  sansExterieur: [
    async ({ context }, use) => {
      await bloquerExterieur(context);
      await use();
    },
    { auto: true },
  ],
});
export { expect };

/** Un autre visiteur (l'équipe, par exemple), avec les réglages des parcours. */
export async function autreContexte(navigateur: Browser): Promise<BrowserContext> {
  const contexte = await navigateur.newContext({ baseURL: ADRESSE, locale: 'fr-FR', timezoneId: 'Africa/Douala' });
  await bloquerExterieur(contexte);
  return contexte;
}

/** Un numéro camerounais tiré au hasard : +2376 suivi de 8 chiffres. */
export function numeroAleatoire(): string {
  let numero = '+2376';
  for (let i = 0; i < 8; i++) {
    numero += Math.floor(Math.random() * 10);
  }
  return numero;
}

/** Les codes envoyés à ce numéro, dans l'ordre, lus à la fin du journal du back (SMS_DRIVER=log). */
function codesEnvoyes(numero: string): string[] {
  let fd: number;
  try {
    fd = openSync(JOURNAL, 'r');
  } catch {
    return [];
  }
  try {
    const taille = fstatSync(fd).size;
    const longueur = Math.min(taille, 1024 * 1024);
    const tampon = Buffer.alloc(longueur);
    readSync(fd, tampon, 0, longueur, taille - longueur);
    return tampon
      .toString('utf8')
      .split('\n')
      .filter((ligne) => ligne.includes(`SMS à ${numero} :`))
      .map((ligne) => /votre code est (\d{6})/.exec(ligne)?.[1])
      .filter((code): code is string => code !== undefined);
  } finally {
    closeSync(fd);
  }
}

/**
 * Attend jusqu'à 10 secondes la dernière ligne « SMS à {numero} : … » du journal et en tire les 6 chiffres du code.
 * `deja` : le nombre de codes déjà envoyés à ce numéro avant la demande, pour ne pas relire un ancien code.
 */
export async function lireCode(numero: string, deja = 0): Promise<string> {
  const fin = Date.now() + 10_000;
  for (;;) {
    const codes = codesEnvoyes(numero);
    if (codes.length > deja) {
      return codes[codes.length - 1];
    }
    if (Date.now() > fin) {
      throw new Error(`Aucun code envoyé à ${numero} dans le journal du back.`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
}

/**
 * Se connecte par /connexion : numéro, code lu dans le journal, puis prénom et nom à la première connexion.
 * Le back impose une minute entre deux codes pour un même numéro (le super admin sert à plusieurs parcours) :
 * si le code est demandé trop tôt, attendre le délai annoncé puis redemander.
 */
export async function seConnecter(page: Page, numero: string, noms?: { prenom: string; nom: string }): Promise<void> {
  await page.goto('/connexion');
  await page.getByLabel('Numéro de téléphone').fill(numero.replace(/^\+237/, ''));
  const champCode = page.getByLabel('Code à 6 chiffres');
  const tropTot = page.getByText(/Attendez \d+ secondes? avant de redemander un code\./);
  for (let essai = 1; ; essai++) {
    const deja = codesEnvoyes(numero).length;
    await page.getByRole('button', { name: 'Recevoir le code' }).click();
    await expect(champCode.or(tropTot)).toBeVisible({ timeout: 15_000 });
    if (await champCode.isVisible()) {
      await champCode.fill(await lireCode(numero, deja));
      break;
    }
    if (essai === 3) {
      throw new Error(`Code refusé trois fois pour ${numero}.`);
    }
    const secondes = Number(/(\d+)/.exec(await tropTot.innerText())?.[1] ?? '60');
    await page.waitForTimeout((secondes + 1) * 1000);
  }
  if (noms) {
    await page.getByLabel('Prénom').fill(noms.prenom);
    await page.getByLabel('Nom', { exact: true }).fill(noms.nom);
    await page.getByRole('button', { name: 'Continuer' }).click();
  }
  await page.waitForURL((url) => !url.pathname.startsWith('/connexion'), { timeout: 20_000 });
}

/** Une vraie photo pour l'envoi : la page capturée en JPEG de 800 × 600. */
export async function photoTest(page: Page): Promise<Buffer> {
  const navigateur = page.context().browser();
  if (!navigateur) {
    throw new Error('Pas de navigateur pour la photo.');
  }
  const contexte = await navigateur.newContext({ viewport: { width: 800, height: 600 }, locale: 'fr-FR' });
  await bloquerExterieur(contexte);
  try {
    const vue = await contexte.newPage();
    await vue.goto(page.url());
    await vue.waitForLoadState('networkidle');
    return await vue.screenshot({ type: 'jpeg', quality: 85 });
  } finally {
    await contexte.close();
  }
}

/** Le numéro du super admin créé par global-setup.ts pour ce lancement. */
export function superAdmin(): string {
  return (JSON.parse(readFileSync(FICHIER_ETAT, 'utf8')) as { superAdmin: string }).superAdmin;
}
