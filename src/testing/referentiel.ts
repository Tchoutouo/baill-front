import { signal } from '@angular/core';
import { Equipement, Quartier } from '../app/api/modeles';

function quartier(slug: string, name: string): Quartier {
  return { slug, name, map: null, parent: null, neighbors: [], stats: null };
}

export const QUARTIERS = [quartier('bastos', 'Bastos'), quartier('melen', 'Melen'), quartier('etoa-meki', 'Étoa-Méki')];
export const EQUIPEMENTS: Equipement[] = [
  { code: 'wifi', label_fr: 'Wi-Fi', label_en: 'Wi-Fi' },
  { code: 'forage', label_fr: 'Forage', label_en: 'Borehole' },
];

/** Le référentiel déjà chargé, avec trois quartiers et deux équipements. */
export function referentielFactice() {
  return {
    quartiers: signal(QUARTIERS),
    quartier: (slug: string) => QUARTIERS.find((q) => q.slug === slug),
    nomQuartier: (slug: string) => QUARTIERS.find((q) => q.slug === slug)?.name ?? null,
    chargerEquipements: vi.fn(),
    equipements: signal(EQUIPEMENTS),
    erreurQuartiers: signal(false),
    erreurEquipements: signal(false),
    rechargerQuartiers: vi.fn(),
    libelleEquipement: (code: string) => EQUIPEMENTS.find((e) => e.code === code)?.label_fr ?? null,
  };
}
