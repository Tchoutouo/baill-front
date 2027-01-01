import { computed, signal } from '@angular/core';
import { Equipement, Quartier, Ville } from '../app/api/modeles';

function quartier(slug: string, name: string): Quartier {
  return { slug, name, aliases: [], map: null, parent: null, neighbors: [], stats: null };
}

export const QUARTIERS = [quartier('bastos', 'Bastos'), quartier('melen', 'Melen'), quartier('etoa-meki', 'Étoa-Méki')];
export const EQUIPEMENTS: Equipement[] = [
  { code: 'wifi', label_fr: 'Wi-Fi', label_en: 'Wi-Fi' },
  { code: 'forage', label_fr: 'Forage', label_en: 'Borehole' },
];

export const VILLES: Ville[] = [
  { slug: 'douala', name: 'Douala', has_map: false, country: { code: 'CM', name: 'Cameroun' }, listings: 4 },
  { slug: 'yaounde', name: 'Yaoundé', has_map: true, country: { code: 'CM', name: 'Cameroun' }, listings: 12 },
];

/**
 * Le référentiel déjà chargé, avec deux villes, trois quartiers et deux équipements. `quartiersDe` rend les mêmes
 * quartiers pour toute ville ; `quartiers` et `erreur` se changent dans un test.
 */
export function referentielFactice() {
  const quartiers = signal(QUARTIERS);
  const erreur = signal(false);
  const carte = computed(() => quartiers().filter((q) => q.map !== null && q.parent === null));
  const quartier = (_ville: string, slug: string) => quartiers().find((q) => q.slug === slug);
  return {
    quartiers,
    erreur,
    villes: signal(VILLES),
    villesVenues: signal(true),
    ville: (slug: string) => VILLES.find((v) => v.slug === slug),
    nomVille: (slug: string) => VILLES.find((v) => v.slug === slug)?.name ?? slug,
    quartiersDe: vi.fn((_ville: string) => quartiers.asReadonly()),
    quartiersCarteDe: (_ville: string) => carte,
    quartier,
    nomQuartier: (ville: string, slug: string) => quartier(ville, slug)?.name ?? null,
    chargerEquipements: vi.fn(),
    equipements: signal(EQUIPEMENTS),
    erreurQuartiers: (_ville: string) => erreur.asReadonly(),
    quartiersCharges: (_ville: string) => computed(() => quartiers().length > 0),
    erreurEquipements: signal(false),
    rechargerQuartiers: vi.fn(),
    libelleEquipement: (code: string) => EQUIPEMENTS.find((e) => e.code === code)?.label_fr ?? null,
  };
}
