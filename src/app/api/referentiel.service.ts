import { httpResource } from '@angular/common/http';
import { computed, inject, Injectable, LOCALE_ID, signal } from '@angular/core';
import { API_BASE } from '../config';
import { ordreAlphabetique } from '../regles/quartiers';
import { Equipement, Quartier } from './modeles';

function donnees<T>(reponse: unknown): T[] {
  const data = (reponse as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}

/** Les quartiers de Yaoundé et les équipements, chargés une fois par instance de l'app. */
@Injectable({ providedIn: 'root' })
export class ReferentielService {
  private readonly base = inject(API_BASE);
  private readonly anglais = inject(LOCALE_ID).toLowerCase().startsWith('en');
  private readonly equipementsDemandes = signal(false);

  private readonly ressourceQuartiers = httpResource<Quartier[]>(() => `${this.base}/villes/yaounde/quartiers`, {
    parse: (r) => donnees<Quartier>(r),
  });

  private readonly ressourceEquipements = httpResource<Equipement[]>(
    () => (this.equipementsDemandes() ? `${this.base}/equipements` : undefined),
    { parse: (r) => donnees<Equipement>(r) },
  );

  readonly quartiers = computed<Quartier[]>(() => (this.ressourceQuartiers.hasValue() ? this.ressourceQuartiers.value() : []));

  /** Les quartiers qui ont une pastille sur la carte, par ordre alphabétique. */
  readonly quartiersCarte = computed<Quartier[]>(() =>
    this.quartiers()
      .filter((q) => q.map !== null && q.parent === null)
      .sort((a, b) => ordreAlphabetique(a.name, b.name)),
  );

  readonly equipements = computed<Equipement[]>(() => (this.ressourceEquipements.hasValue() ? this.ressourceEquipements.value() : []));

  /** La liste des quartiers n'est pas venue : sans elle, on ne peut pas choisir le quartier d'une annonce. */
  readonly erreurQuartiers = computed(() => this.ressourceQuartiers.status() === 'error');

  /** La liste des équipements n'est pas venue : l'annonce part sans, ils s'ajoutent plus tard. */
  readonly erreurEquipements = computed(() => this.ressourceEquipements.status() === 'error');

  quartier(slug: string): Quartier | undefined {
    return this.quartiers().find((q) => q.slug === slug);
  }

  nomQuartier(slug: string): string | null {
    return this.quartier(slug)?.name ?? null;
  }

  /** Redemande la liste des quartiers (« Réessayer ») : sinon, elle n'est chargée qu'une fois par instance de l'app. */
  rechargerQuartiers(): void {
    this.ressourceQuartiers.reload();
  }

  chargerEquipements(): void {
    this.equipementsDemandes.set(true);
  }

  libelleEquipement(code: string): string | null {
    const equipement = this.equipements().find((e) => e.code === code);
    if (!equipement) {
      return null;
    }
    return this.anglais ? equipement.label_en : equipement.label_fr;
  }
}
