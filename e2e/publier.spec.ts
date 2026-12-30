import { randomBytes } from 'node:crypto';
import { autreContexte, expect, lireCode, numeroAleatoire, photoTest, seConnecter, superAdmin, test } from './outils';

/** 40 caractères. */
const DESCRIPTION = 'Chambre propre et calme, près du marché.';

test("publier, relire, voir l'annonce en ligne", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const numero = numeroAleatoire();
  const continuer = () => page.locator('.pbar button[type=submit]').click();

  await page.goto('/publier');
  // L'écran d'aide d'abord ; ce parcours remplit le formulaire à la main.
  await expect(page.getByRole('heading', { name: 'Publiez en 2 minutes' })).toBeVisible();
  await page.getByRole('button', { name: 'Remplir moi-même' }).click();
  await expect(page.getByText('Étape 1 sur 5')).toBeVisible();
  await page.getByText('Le propriétaire', { exact: true }).click();
  await page.getByText('Non', { exact: true }).click();
  await page.getByText('Chambre', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Quartier' }).fill('mel');
  await page.getByRole('option', { name: 'Melen', exact: true }).click();
  await continuer();

  await expect(page.getByText('Étape 2 sur 5')).toBeVisible();
  const photo = await photoTest(page);
  await page.locator('input[type=file]').setInputFiles({ name: 'chambre.jpg', mimeType: 'image/jpeg', buffer: photo });
  // La photo est envoyée : plus de vignette en cours d'envoi ni en échec.
  await expect(page.locator('.pgrid img')).toHaveCount(1, { timeout: 60_000 });
  await expect(page.locator('.tile.up, .tile.ko')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByText('Couverture', { exact: true })).toBeVisible();
  await continuer();

  await expect(page.getByText('Étape 3 sur 5')).toBeVisible();
  await page.getByLabel('Loyer par mois (FCFA)').fill('30000');
  const avance = page.getByRole('button', { name: /Avance \(en mois\).*un mois de plus/ });
  await avance.click();
  await avance.click();
  await page.getByRole('button', { name: /Caution \(en mois\).*un mois de plus/ }).click();
  await continuer();

  await expect(page.getByText('Étape 4 sur 5')).toBeVisible();
  await page.getByLabel('Description').fill(DESCRIPTION);
  await continuer();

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
  const reference = new URL(page.url()).searchParams.get('envoyee') ?? '';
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
