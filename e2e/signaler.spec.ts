import { autreContexte, expect, seConnecter, superAdmin, test } from './outils';

test('signaler une annonce', async ({ page, browser }) => {
  test.setTimeout(180_000);
  // Une fiche de démonstration (les parcours de publication en ajoutent d'autres, plus récentes).
  await page.goto('/recherche?periode=mois');
  await page.locator('bn-carte-annonce', { hasText: '[Démo]' }).first().locator('a.lien').click();
  await expect(page.getByText('Le vrai prix', { exact: true }).first()).toBeVisible();
  const reference = /\/annonce\/(BN-\d+)/.exec(page.url())?.[1] ?? '';
  expect(reference).not.toBe('');

  await page.getByRole('button', { name: "Signaler l'annonce" }).click();
  const feuille = page.locator('dialog[open]');
  await feuille.getByText("On m'a demandé de payer la visite").click();
  await feuille.getByRole('button', { name: 'Envoyer le signalement' }).click();
  await expect(feuille.getByText(/^Merci\./)).toBeVisible();

  // Les frais de visite passent en tête de la liste de l'équipe.
  const equipe = await autreContexte(browser);
  const admin = await equipe.newPage();
  const { numero, motDePasse } = superAdmin();
  await seConnecter(admin, numero, motDePasse);
  await admin.goto('/equipe/signalements');
  const premier = admin.locator('article.signalee').first();
  await expect(premier).toContainText(reference);
  await expect(premier.getByText('Frais de visite', { exact: true })).toBeVisible();
  await equipe.close();
});
