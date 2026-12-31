import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const manifeste = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));

/** Largeur et hauteur d'un PNG, lues dans son en-tête (IHDR : octets 16 à 23). */
function dimensions(url) {
  const octets = readFileSync(url);
  assert.equal(octets.subarray(1, 4).toString('latin1'), 'PNG', `${url.pathname} n'est pas un PNG`);
  return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
}

test("le manifeste dit qui est l'application : identifiant, langue, description", () => {
  assert.equal(manifeste.id, '/');
  assert.equal(manifeste.lang, 'fr');
  assert.equal(manifeste.description, 'Chambres, studios et meublés à louer au Cameroun, relus par notre équipe.');
});

test("deux captures de téléphone (780 × 1688), l'accueil et une annonce", () => {
  assert.deepEqual(
    manifeste.screenshots.map((c) => ({ ...c })),
    [
      { src: 'captures/accueil.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: "L'accueil" },
      { src: 'captures/fiche.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'Une annonce' },
    ],
  );
});

test('les fichiers des captures existent, aux dimensions annoncées', () => {
  for (const capture of manifeste.screenshots ?? []) {
    const url = new URL(`../public/${capture.src}`, import.meta.url);
    assert.ok(existsSync(url), `${capture.src} manque`);
    const { largeur, hauteur } = dimensions(url);
    assert.equal(`${largeur}x${hauteur}`, capture.sizes, capture.src);
  }
  assert.equal((manifeste.screenshots ?? []).length, 2);
});
