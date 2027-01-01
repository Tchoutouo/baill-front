import { expect, test } from './outils';

const champ = 'Décrivez le logement que vous cherchez';

test('chercher, ouvrir une fiche et WhatsApp', async ({ page, context }, testInfo) => {
  await page.goto('/');
  await page.getByLabel(champ).fill('à Melen');
  await page.getByLabel(champ).press('Enter');
  await page.waitForURL(/[?&]quartier=melen(&|$)/);
  await expect(page.locator('.etiquette .texte', { hasText: 'Melen' })).toBeVisible();
  await expect(page.locator('bn-carte-annonce').first()).toBeVisible();

  await page.getByRole('link', { name: /^À la nuit/ }).click();
  await page.waitForURL(/periode=nuit/);
  await page.getByRole('link', { name: /^Au mois/ }).click();
  await page.waitForURL(/periode=mois/);
  await expect(page.locator('bn-carte-annonce').first()).toBeVisible();

  if (testInfo.project.name === 'telephone') {
    await page.getByRole('button', { name: 'Carte', exact: true }).click();
    // Melen est déjà choisie, par la phrase tapée : la toucher la retire, la toucher encore la remet.
    // Le nom accessible normalise l'espace insécable d'avant les deux-points en espace simple.
    const melen = page.getByRole('button', { name: /^Melen\s:/ });
    await expect(melen).toHaveAttribute('aria-pressed', 'true');
    await melen.click();
    await expect(melen).toHaveAttribute('aria-pressed', 'false');
    await melen.click();
    await expect(melen).toHaveAttribute('aria-pressed', 'true');
    await page.waitForURL(/[?&]quartier=melen(&|$)/);
    await page.getByRole('button', { name: /^Voir (les \d+|l'annonce) à Melen$/ }).click();
  }

  await page.locator('bn-carte-annonce a.lien').first().click();
  await expect(page.getByText('Le vrai prix', { exact: true }).first()).toBeVisible();

  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'ok' }));
  // Sur téléphone, « Contacter » est dans la barre du bas ; sur ordinateur, sous le prix.
  await page.getByRole('button', { name: 'Contacter' }).filter({ visible: true }).first().click();
  const fenetre = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Ouvrir WhatsApp' }).click();
  const whatsapp = await fenetre;
  await whatsapp.waitForURL(/^https:\/\/wa\.me\/237/);
  expect(whatsapp.url()).toContain('text=Bonjour');
});

test("choisir Douala sur l'accueil, chercher, puis ouvrir un de ses quartiers", async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Changer de ville, actuellement Yaoundé' }).click();
  await page.getByRole('dialog', { name: 'Choisir une ville' }).getByRole('button', { name: /^Douala\b/ }).click();
  await expect(page.getByRole('button', { name: 'Changer de ville, actuellement Douala' })).toBeVisible();

  // La phrase se lit dans la ville choisie, et l'adresse de la recherche la garde.
  await page.getByLabel(champ).fill('un studio meublé');
  await page.getByLabel(champ).press('Enter');
  await page.waitForURL(/\/recherche\?(.*&)?ville=douala(&|$)/);

  const reponse = await page.goto('/douala/akwa');
  expect(reponse?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Logements à louer à Akwa, Douala');
});

test('le même parcours en 3G simulée (téléphone)', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'telephone', 'Le réseau lent se simule sur téléphone.');
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: 204_800,
    uploadThroughput: 96_000,
  });
  const etape = async (nom: string, action: () => Promise<void>): Promise<void> => {
    const debut = Date.now();
    await action();
    expect(Date.now() - debut, `${nom} : en moins de 15 secondes`).toBeLessThan(15_000);
  };

  // L'accueil chargé (son JavaScript aussi), pour que la phrase tapée ensuite ne se perde pas.
  await etape("l'accueil", async () => {
    await page.goto('/', { waitUntil: 'load', timeout: 15_000 });
    await expect(page.getByLabel(champ)).toBeVisible({ timeout: 15_000 });
  });
  await etape('les résultats', async () => {
    await page.getByLabel(champ).fill('à Melen');
    await page.getByLabel(champ).press('Enter');
    await expect(page.locator('bn-carte-annonce').first()).toBeVisible({ timeout: 15_000 });
  });
  await etape('la fiche', async () => {
    await page.locator('bn-carte-annonce a.lien').first().click();
    await expect(page.getByText('Le vrai prix', { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  });
  await etape('« Contacter »', async () => {
    await page.getByRole('button', { name: 'Contacter' }).filter({ visible: true }).first().click();
    await expect(page.getByRole('button', { name: 'Ouvrir WhatsApp' })).toBeVisible({ timeout: 15_000 });
  });
});

test('en anglais', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('What are you looking for?');
});

// Une adresse bricolée à la main (valeurs fausses ou inconnues) donne la recherche par défaut, pas une erreur.
test('adresse bricolée', async ({ page }) => {
  const reponse = await page.goto('/recherche?periode=mois&max=abc&page=0&type=chateau');
  expect(reponse?.status()).toBe(200);
  await expect(page.locator('p.nombre')).toBeVisible();
});
