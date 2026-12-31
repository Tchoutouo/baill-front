import { Route, UrlSegment, UrlSegmentGroup } from '@angular/router';
import { cleQuartier, SLUGS_RESERVES, VILLE_PAR_DEFAUT, villeQuartierMatcher } from './villes';

function chemin(adresse: string) {
  const segments = adresse.split('/').map((s) => new UrlSegment(s, {}));
  return villeQuartierMatcher(segments, new UrlSegmentGroup(segments, {}), {} as Route);
}

describe('villes', () => {
  it('la ville par défaut est Yaoundé', () => {
    expect(VILLE_PAR_DEFAUT).toBe('yaounde');
    expect(SLUGS_RESERVES).toContain('annonce');
    expect(SLUGS_RESERVES).toContain('mot-de-passe');
  });

  it('villeQuartierMatcher lit /{ville}/{quartier}', () => {
    const r = chemin('douala/akwa');
    expect(r?.consumed.map((s) => s.path)).toEqual(['douala', 'akwa']);
    expect(r?.posParams?.['ville'].path).toBe('douala');
    expect(r?.posParams?.['quartier'].path).toBe('akwa');
    expect(chemin('yaounde/etoa-meki')?.posParams?.['quartier'].path).toBe('etoa-meki');
  });

  it('villeQuartierMatcher refuse les pages fixes et les autres formes', () => {
    for (const adresse of ['annonce/BN-12', 'compte/annonces', 'equipe/quartiers', 'en/douala', 'douala', 'douala/akwa/x', 'Douala/akwa', 'douala/Akwa']) {
      expect(chemin(adresse), adresse).toBeNull();
    }
    expect(chemin(`${'a'.repeat(61)}/akwa`)).toBeNull();
  });
});

describe('cleQuartier', () => {
  it('la clé du back : sans accents, sans casse, sans espaces, tirets, apostrophes ni points', () => {
    expect(cleQuartier('Mvog-Ada  Nord')).toBe('mvogadanord');
    expect(cleQuartier("Ndog'Passi.")).toBe('ndogpassi');
    expect(cleQuartier('BÉPANDA')).toBe('bepanda');
    expect(cleQuartier('Nkol’Eton')).toBe('nkoleton');
    expect(cleQuartier('Bœuf')).toBe('boeuf');
  });
});
