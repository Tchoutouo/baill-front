import { expect, test } from './outils';

test('les favoris', async ({ page }) => {
  await page.goto('/recherche?periode=mois');
  const carte = page.locator('bn-carte-annonce').first();
  await carte.getByRole('button', { name: /^Favori/ }).click();
  await expect(carte.getByRole('button', { name: /^Favori/ })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/favoris');
  await expect(page.locator('bn-carte-annonce')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('bn-carte-annonce')).toHaveCount(1);

  // Retiré, le favori reste sur la page, le cœur vide, jusqu'à la prochaine visite (on peut le remettre).
  const coeur = page.locator('bn-carte-annonce').getByRole('button', { name: /^Favori/ });
  await coeur.click();
  await expect(coeur).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('bn-carte-annonce')).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("Vous n'avez pas encore de favori.")).toBeVisible();
});
