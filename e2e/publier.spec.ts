import { randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { autreContexte, expect, lireCode, numeroAleatoire, photoTest, seConnecter, superAdmin, test } from './outils';

/** 40 caractères. */
const DESCRIPTION = 'Chambre propre et calme, près du marché.';

const continuer = (page: Page) => page.locator('.pbar button[type=submit]').click();

/** L'écran d'aide, « Remplir moi-même », puis le début de l'étape 1 : le propriétaire, pas meublé, une chambre. */
async function commencer(page: Page): Promise<void> {
  await page.goto('/publier');
  // L'écran d'aide d'abord ; ces parcours remplissent le formulaire à la main.
  await expect(page.getByRole('heading', { name: 'Publiez en 2 minutes' })).toBeVisible();
  await page.getByRole('button', { name: 'Remplir moi-même' }).click();
  await expect(page.getByText('Étape 1 sur 5')).toBeVisible();
  await page.getByText('Le propriétaire', { exact: true }).click();
  await page.getByText('Non', { exact: true }).click();
  await page.getByText('Chambre', { exact: true }).click();
}

/**
 * Les étapes 2 à 5 (une photo, 30 000 FCFA par mois, la description, le numéro), puis le compte créé et le numéro
 * confirmé par SMS. Rend la référence de l'annonce envoyée, une fois sur « Mes annonces ».
 */
async function envoyer(page: Page, numero: string): Promise<string> {
  await expect(page.getByText('Étape 2 sur 5')).toBeVisible();
  const photo = await photoTest(page);
  await page.locator('input[type=file]').setInputFiles({ name: 'chambre.jpg', mimeType: 'image/jpeg', buffer: photo });
  // La photo est envoyée : plus de vignette en cours d'envoi ni en échec.
  await expect(page.locator('.pgrid img')).toHaveCount(1, { timeout: 60_000 });
  await expect(page.locator('.tile.up, .tile.ko')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByText('Couverture', { exact: true })).toBeVisible();
  await continuer(page);

  await expect(page.getByText('Étape 3 sur 5')).toBeVisible();
  await page.getByLabel('Loyer par mois (FCFA)').fill('30000');
  const avance = page.getByRole('button', { name: /Avance \(en mois\).*un mois de plus/ });
  await avance.click();
  await avance.click();
  await page.getByRole('button', { name: /Caution \(en mois\).*un mois de plus/ }).click();
  await continuer(page);

  await expect(page.getByText('Étape 4 sur 5')).toBeVisible();
  await page.getByLabel('Description').fill(DESCRIPTION);
  await continuer(page);

  await expect(page.getByText('Étape 5 sur 5')).toBeVisible();
  // Nom exact : la feuille « Confirmez votre numéro WhatsApp », fermée, porte aussi ces mots.
  await page.getByLabel('Numéro WhatsApp', { exact: true }).fill(numero.replace(/^\+237/, ''));
  await page.getByText("J'accepte que ces numéros soient donnés", { exact: false }).click();
  await page.getByRole('button', { name: "Envoyer l'annonce" }).click();

  // Pas encore de compte : la feuille propose d'en créer un, le numéro WhatsApp déjà dans « Email ou numéro ».
  const inscription = page.getByRole('dialog', { name: 'Créez votre compte' });
  await expect(inscription.getByLabel('Email ou numéro')).not.toHaveValue('');
  await inscription.getByLabel('Prénom').fill('Paul');
  await inscription.getByLabel('Nom', { exact: true }).fill('Parcours');
  await inscription.getByLabel('Mot de passe', { exact: true }).fill(randomBytes(12).toString('base64url'));
  await inscription.getByRole('button', { name: 'Créer mon compte' }).click();

  // Puis le numéro WhatsApp, confirmé une fois par SMS.
  const confirmation = page.getByRole('dialog', { name: 'Confirmez votre numéro WhatsApp' });
  await confirmation.getByRole('button', { name: 'Recevoir le code' }).click();
  await confirmation.getByLabel('Code à 6 chiffres').fill(await lireCode(numero));
  await page.waitForURL(/\/compte\/annonces\?envoyee=BN-\d+/, { timeout: 30_000 });
  return new URL(page.url()).searchParams.get('envoyee') ?? '';
}

test("publier, relire, voir l'annonce en ligne", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const numero = numeroAleatoire();

  await commencer(page);
  // Yaoundé, la ville par défaut, est déjà choisie : le quartier dans sa liste.
  await page.getByRole('combobox', { name: 'Quartier' }).fill('mel');
  await page.getByRole('option', { name: 'Melen', exact: true }).click();
  await continuer(page);

  const reference = await envoyer(page, numero);
  const carte = page.locator('article.annonce', { hasText: reference });
  await expect(carte.getByText('En attente de relecture', { exact: true })).toBeVisible();

  // L'équipe relit et accepte.
  const equipe = await autreContexte(browser);
  const relecteur = await equipe.newPage();
  const admin = superAdmin();
  await seConnecter(relecteur, admin.numero, admin.motDePasse);
  await relecteur.goto('/equipe/relecture');
  await relecteur.locator('a.annonce', { hasText: reference }).click();
  await relecteur.getByRole('button', { name: 'Accepter', exact: true }).click();
  await expect(relecteur.getByText('Annonce acceptée.', { exact: true })).toBeVisible();
  await equipe.close();

  // L'annonce est en ligne, pour tout le monde et pour son bailleur.
  const reponse = await page.goto(`/annonce/${reference}`);
  expect(reponse?.status()).toBe(200);
  await expect(page.locator('h1')).toContainText('Chambre');
  await expect(page.locator('h1')).toContainText('Melen');
  await page.goto('/compte/annonces');
  await expect(page.locator('article.annonce', { hasText: reference }).getByText('En ligne', { exact: true })).toBeVisible();
});

test('publier à Garoua avec un quartier tapé', async ({ page }) => {
  test.setTimeout(240_000);
  const numero = numeroAleatoire();

  await commencer(page);
  await page.getByRole('combobox', { name: 'Ville' }).fill('gar');
  await page.getByRole('option', { name: 'Garoua', exact: true }).click();
  // Garoua n'a pas encore de quartiers dans la liste : le nom se tape tout de suite.
  await expect(page.getByText("L'équipe l'ajoutera à la liste après vérification.", { exact: true })).toBeVisible();
  await page.getByLabel('Nom du quartier').fill('Poumpoumré');
  await continuer(page);

  const reference = await envoyer(page, numero);
  const carte = page.locator('article.annonce', { hasText: reference });
  await expect(carte.getByText('En attente de relecture', { exact: true })).toBeVisible();
  await expect(carte.locator('.lieu')).toHaveText('Poumpoumré, Garoua');
  await expect(carte.getByText("Quartier en attente de vérification par l'équipe", { exact: true })).toBeVisible();
});
