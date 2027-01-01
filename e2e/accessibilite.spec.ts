import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './outils';

test('aucune violation AA', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/recherche?periode=mois');
  const fiche = await page.locator('bn-carte-annonce a.lien').first().getAttribute('href');
  expect(fiche).toBeTruthy();

  const adresses = [
    '/',
    '/recherche?periode=mois',
    fiche ?? '',
    '/publier',
    '/connexion',
    '/connexion?mode=inscription',
    '/mot-de-passe/nouveau?token=essai&email=awa%40exemple.cm',
    '/favoris',
    '/comment-ca-marche',
  ];
  const violations: string[] = [];
  for (const adresse of adresses) {
    await page.goto(adresse);
    await page.waitForLoadState('networkidle');
    if (adresse === '/publier') {
      // « Un instant… » tant que la page ne sait pas si l'aide est disponible : l'analyse porte sur l'écran d'aide.
      await expect(page.getByRole('heading', { name: 'Publiez en 2 minutes' })).toBeVisible();
    }
    const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    for (const v of resultat.violations) {
      violations.push(`${adresse} : ${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`);
    }
  }
  expect(violations).toEqual([]);
});

test("le premier Tab mène au lien d'évitement", async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();
});
