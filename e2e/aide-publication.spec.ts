import { randomBytes } from 'node:crypto';
import { expect, lireCode, numeroAleatoire, photoTest, test } from './outils';

/**
 * L'écran d'aide avec les pilotes de test du back (PUBLICATION_IA_PILOTE et TRANSCRIPTION_PILOTE à « faux ») :
 * les règles lisent le message (studio, meublé, Bastos, 25 000 la nuit, climatisation, gardien), la fausse IA ajoute
 * la télévision vue sur la photo, le titre et la description, et propose la photo en couverture.
 */
const MESSAGE = 'Studio meublé à Bastos, 25 000 la nuit, climatisé, gardien';

// Un micro simulé par Chromium, autorisé sans question : la note vocale s'enregistre comme sur un téléphone.
// (Playwright refuse ces options dans un groupe : elles valent pour tout le fichier, sans effet sur le premier parcours.)
test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
});

test("remplir avec l'aide, vérifier, envoyer", async ({ page }) => {
  test.setTimeout(240_000);
  const numero = numeroAleatoire();
  const continuer = () => page.locator('.pbar button[type=submit]').click();
  const groupe = (legende: string) => page.locator('fieldset', { has: page.locator('legend', { hasText: legende }) });
  const puce = (nom: string) => page.locator('label.puce', { hasText: nom });

  await page.goto('/publier');
  await expect(page.getByRole('heading', { name: 'Publiez en 2 minutes' })).toBeVisible();
  const photo = await photoTest(page);
  await page.locator('input[type=file]').setInputFiles({ name: 'studio.jpg', mimeType: 'image/jpeg', buffer: photo });
  await expect(page.locator('.pgrid img')).toHaveCount(1, { timeout: 60_000 });
  await page.getByLabel('ou écrivez').fill(MESSAGE);
  await page.getByRole('button', { name: 'Remplir mon annonce' }).click();

  await expect(page.getByText('Étape 1 sur 5')).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('.bandeau')).toHaveText(/^\s*Nous avons rempli \d+ champs\. Vérifiez chaque étape\./);
  await expect(page.getByRole('radio', { name: 'Studio', exact: true })).toBeChecked();
  await expect(groupe('Type de logement')).toContainText('À vérifier');
  await expect(page.getByRole('combobox', { name: 'Quartier' })).toHaveValue('Bastos');
  // Le message ne dit pas qui publie : la personne le choisit, comme à la main.
  await page.getByText('Le propriétaire', { exact: true }).click();
  await continuer();

  await expect(page.getByText('Étape 2 sur 5')).toBeVisible();
  await expect(page.getByText('Couverture', { exact: true })).toBeVisible();
  await continuer();

  await expect(page.getByText('Étape 3 sur 5')).toBeVisible();
  await expect(page.getByLabel('Prix par nuit (FCFA)')).toHaveValue('25000');
  await continuer();

  await expect(page.getByText('Étape 4 sur 5')).toBeVisible();
  await expect(page.getByLabel('Titre')).toHaveValue('Studio meublé climatisé');
  for (const nom of ['Climatisation', 'Télévision', 'Gardien']) {
    await expect(puce(nom).locator('input')).toBeChecked();
    await expect(puce(nom)).toContainText('À vérifier');
  }
  await expect(page.getByLabel('Description')).not.toHaveValue('');
  await continuer();

  await expect(page.getByText('Étape 5 sur 5')).toBeVisible();
  await page.getByLabel('Numéro WhatsApp', { exact: true }).fill(numero.replace(/^\+237/, ''));
  await page.getByText("J'accepte que ces numéros soient donnés", { exact: false }).click();
  const envoi = page.waitForRequest((r) => r.method() === 'POST' && /\/api\/v1\/bailleur\/annonces$/.test(r.url()), { timeout: 90_000 });
  await page.getByRole('button', { name: "Envoyer l'annonce" }).click();

  const inscription = page.getByRole('dialog', { name: 'Créez votre compte' });
  await inscription.getByLabel('Prénom').fill('Awa');
  await inscription.getByLabel('Nom', { exact: true }).fill('Assistée');
  await inscription.getByLabel('Mot de passe', { exact: true }).fill(randomBytes(12).toString('base64url'));
  await inscription.getByRole('button', { name: 'Créer mon compte' }).click();

  const confirmation = page.getByRole('dialog', { name: 'Confirmez votre numéro WhatsApp' });
  await confirmation.getByRole('button', { name: 'Recevoir le code' }).click();
  await confirmation.getByLabel('Code à 6 chiffres').fill(await lireCode(numero));
  expect((await envoi).postDataJSON()).toMatchObject({ source: 'assistant', price_night: 25000, quartier: 'bastos', type: 'studio' });
  await page.waitForURL(/\/compte\/annonces\?envoyee=BN-\d+/, { timeout: 30_000 });
});

test.describe('note vocale', () => {
  test('dicter la description', async ({ page }) => {
    await page.goto('/publier');
    await expect(page.getByRole('heading', { name: 'Publiez en 2 minutes' })).toBeVisible();
    await page.getByRole('button', { name: 'Décrire à voix haute' }).click();
    await expect(page.getByRole('button', { name: "Arrêter l'enregistrement" })).toBeVisible();
    await page.waitForTimeout(2_000);
    await page.getByRole('button', { name: "Arrêter l'enregistrement" }).click();
    await expect(page.getByLabel('ou écrivez')).toHaveValue(/Studio meublé à Bastos, 25 000 la nuit/, { timeout: 30_000 });
  });
});
