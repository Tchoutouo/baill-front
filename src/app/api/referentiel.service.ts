import { httpResource, HttpResourceRef } from '@angular/common/http';
import { computed, inject, Injectable, Injector, LOCALE_ID, runInInjectionContext, Signal, signal, untracked } from '@angular/core';
import { API_BASE } from '../config';
import { ordreAlphabetique } from '../regles/quartiers';
import { NOM_VILLE_PAR_DEFAUT, VILLE_PAR_DEFAUT } from '../regles/villes';
import { Equipement, Quartier, Ville } from './modeles';

function donnees<T>(reponse: unknown): T[] {
  const data = (reponse as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}

/** Une ville et ses quartiers, chargés à la première demande. */
interface ListeDeVille {
  ressource: HttpResourceRef<Quartier[] | undefined>;
  quartiers: Signal<Quartier[]>;
  carte: Signal<Quartier[]>;
  erreur: Signal<boolean>;
  charges: Signal<boolean>;
}

/**
 * Les villes ouvertes, les quartiers de chaque ville et les équipements : chaque liste est chargée à sa première
 * demande, une fois par instance de l'app (une fois par ville pour les quartiers).
 */
@Injectable({ providedIn: 'root' })
export class ReferentielService {
  private readonly base = inject(API_BASE);
  private readonly injector = inject(Injector);
  private readonly anglais = inject(LOCALE_ID).toLowerCase().startsWith('en');
  private readonly equipementsDemandes = signal(false);
  private readonly listes = new Map<string, ListeDeVille>();

  private readonly ressourceEquipements = httpResource<Equipement[]>(
    () => (this.equipementsDemandes() ? `${this.base}/equipements` : undefined),
    { parse: (r) => donnees<Equipement>(r) },
  );

  /**
   * Les villes ouvertes, demandées dès le départ : le pied de page les montre sur chaque page. Créée à la première
   * lecture, la ressource pouvait naître dans les `params` d'une autre (la rangée de l'accueil), ce qu'Angular refuse
   * (NG0992, au rendu serveur de l'accueil).
   */
  private readonly ressourceVilles = httpResource<Ville[]>(() => `${this.base}/villes`, { parse: (r) => donnees<Ville>(r) });
  /** Vide tant qu'elles ne sont pas venues. */
  readonly villes = computed<Ville[]>(() => (this.ressourceVilles.hasValue() ? this.ressourceVilles.value() : []));
  /** Vrai une fois la réponse de GET /villes venue, ou en panne : on ne l'attend plus. */
  readonly villesVenues = computed(() => !this.ressourceVilles.isLoading());

  readonly equipements = computed<Equipement[]>(() => (this.ressourceEquipements.hasValue() ? this.ressourceEquipements.value() : []));

  /** La liste des équipements n'est pas venue : l'annonce part sans, ils s'ajoutent plus tard. */
  readonly erreurEquipements = computed(() => this.ressourceEquipements.status() === 'error');

  ville(slug: string): Ville | undefined {
    return this.villes().find((v) => v.slug === slug);
  }

  /** Les quartiers de la liste de cette ville ; vide tant qu'ils ne sont pas venus. */
  /** Le nom d'une ville ; tant que la liste n'est pas venue, Yaoundé par son nom et les autres par leur slug. */
  nomVille(slug: string): string {
    return this.ville(slug)?.name ?? (slug === VILLE_PAR_DEFAUT ? NOM_VILLE_PAR_DEFAUT : slug);
  }

  quartiersDe(ville: string): Signal<Quartier[]> {
    return this.liste(ville).quartiers;
  }

  /** Les quartiers de cette ville qui ont une pastille sur la carte, par ordre alphabétique. */
  quartiersCarteDe(ville: string): Signal<Quartier[]> {
    return this.liste(ville).carte;
  }

  /** La liste des quartiers de cette ville n'est pas venue : sans elle, on ne peut pas choisir le quartier d'une annonce. */
  erreurQuartiers(ville: string): Signal<boolean> {
    return this.liste(ville).erreur;
  }

  quartier(ville: string, slug: string): Quartier | undefined {
    return this.quartiersDe(ville)().find((q) => q.slug === slug);
  }

  nomQuartier(ville: string, slug: string): string | null {
    return this.quartier(ville, slug)?.name ?? null;
  }

  /** La liste des quartiers de cette ville est venue, même vide : une ville sans liste fait taper le nom du quartier. */
  quartiersCharges(ville: string): Signal<boolean> {
    return this.liste(ville).charges;
  }

  /** Redemande les quartiers d'une ville (« Réessayer ») : sinon, ils ne sont chargés qu'une fois par instance de l'app. */
  rechargerQuartiers(ville: string): void {
    this.liste(ville).ressource.reload();
  }

  /** La liste d'une ville, créée à sa première demande. */
  private liste(ville: string): ListeDeVille {
    let liste = this.listes.get(ville);
    if (liste === undefined) {
      liste = this.creer(() => {
        const ressource = httpResource<Quartier[]>(() => `${this.base}/villes/${encodeURIComponent(ville)}/quartiers`, {
          parse: (r) => donnees<Quartier>(r),
        });
        const quartiers = computed<Quartier[]>(() => (ressource.hasValue() ? ressource.value() : []));
        return {
          ressource,
          quartiers,
          carte: computed(() =>
            quartiers()
              .filter((q) => q.map !== null && q.parent === null)
              .sort((a, b) => ordreAlphabetique(a.name, b.name)),
          ),
          erreur: computed(() => ressource.status() === 'error'),
          charges: computed(() => ressource.hasValue()),
        };
      });
      this.listes.set(ville, liste);
    }
    return liste;
  }

  /** Une ressource créée à la demande, hors de tout contexte réactif (un computed, un gabarit), dans l'injecteur du service. */
  private creer<T>(fabrique: () => T): T {
    return untracked(() => runInInjectionContext(this.injector, fabrique));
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
