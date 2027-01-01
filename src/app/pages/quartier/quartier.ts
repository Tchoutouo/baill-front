import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  LOCALE_ID,
  RESPONSE_INIT,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { erreurDepuis, estIntrouvable } from '../../api/erreurs';
import { signalerPanne } from '../../commun/panne-serveur';
import { PageRecherche, Periode } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { Seo } from '../../commun/seo.service';
import { FILTRES_VIDES, paramsVille } from '../../regles/filtres-url';
import { nombre, prix } from '../../regles/prix';
import { CarteAnnonce } from '../../ui/carte-annonce/carte-annonce';
import { Pagination } from '../../ui/pagination/pagination';
import { Introuvable } from '../introuvable/introuvable';

const ENTIER = /^\d+$/;

/**
 * La page d'un quartier, par exemple /yaounde/melen ou /douala/akwa : un court texte tiré de ses chiffres, ses annonces au
 * mois ou à la nuit, un lien vers la recherche et les quartiers voisins. Rendue par le serveur pour que Google la lise.
 */
@Component({
  selector: 'bn-quartier',
  imports: [RouterLink, CarteAnnonce, Pagination, Introuvable],
  templateUrl: './quartier.html',
  styleUrl: './quartier.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuartierPage {
  private readonly api = inject(AnnoncesApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly seo = inject(Seo);
  private readonly locale = inject(LOCALE_ID);
  /** Fourni seulement par le serveur de rendu. */
  private readonly reponse = inject(RESPONSE_INIT, { optional: true });

  /** Les slugs de l'adresse. */
  readonly ville = input.required<string>();
  readonly quartier = input.required<string>();
  /** ?periode= et ?page= de l'adresse. */
  readonly periode = input<string>();
  readonly page = input<string>();

  protected readonly periodeAffichee = computed<Periode>(() => (this.periode() === 'nuit' ? 'nuit' : 'mois'));
  protected readonly numeroPage = computed(() => {
    const brute = this.page();
    return brute !== undefined && ENTIER.test(brute) && Number(brute) >= 1 ? Number(brute) : 1;
  });
  protected readonly tailles = '(min-width: 900px) 340px, (min-width: 640px) 50vw, calc(100vw - 32px)';

  protected readonly ressource = rxResource({
    params: () => ({ ville: this.ville(), slug: this.quartier() }),
    stream: ({ params }) => this.api.quartier(params.ville, params.slug).pipe(tap({ error: (e: unknown) => signalerPanne(this.reponse, e) })),
  });
  protected readonly q = computed(() => (this.ressource.hasValue() ? this.ressource.value() : null));
  protected readonly erreur = computed(() => (this.ressource.status() === 'error' ? erreurDepuis(this.ressource.error()) : null));
  protected readonly introuvable = computed(() => {
    const e = this.erreur();
    return e !== null && estIntrouvable(e);
  });

  /** Les annonces, demandées une fois le quartier connu : un slug inconnu ne lance pas de recherche. */
  protected readonly annonces = rxResource({
    params: () => {
      const q = this.q();
      return q ? { ville: this.ville(), slug: q.slug, periode: this.periodeAffichee(), page: this.numeroPage() } : undefined;
    },
    stream: ({ params }) =>
      this.api
        .rechercher({ ...FILTRES_VIDES, ville: params.ville, periode: params.periode, quartier: [params.slug] }, params.page)
        .pipe(tap({ error: (e: unknown) => signalerPanne(this.reponse, e) })),
  });

  /** Les annonces affichées : pendant le chargement d'un autre onglet ou d'une autre page, les précédentes restent. */
  protected readonly resultats = linkedSignal<{ valeur: PageRecherche | undefined; chargement: boolean }, PageRecherche | undefined>({
    source: () => ({ valeur: this.annonces.hasValue() ? this.annonces.value() : undefined, chargement: this.annonces.isLoading() }),
    computation: (s, precedent) => s.valeur ?? (s.chargement ? precedent?.value : undefined),
  });
  protected readonly annoncesEnPanne = computed(() => this.annonces.status() === 'error');

  protected readonly nomVille = computed(() => this.referentiel.nomVille(this.ville()));
  /** Les liens de la page : la page du quartier, ses voisins, la recherche dans la ville. */
  protected readonly lienRecherche = computed(() => ({ ...paramsVille(this.ville()), periode: this.periodeAffichee(), quartier: this.q()?.slug }));

  protected readonly titre = computed(() => {
    const nom = this.q()?.name ?? '';
    const ville = this.nomVille();
    return $localize`:@@quartier.titre:Logements à louer à ${nom}:quartier:, ${ville}:ville:`;
  });
  protected readonly phraseTypes = computed(() => {
    const nom = this.q()?.name ?? '';
    return $localize`:@@quartier.types:Chambres, studios, appartements et meublés à louer à ${nom}:quartier:.`;
  });
  /** Pour un quartier de la carte : le nombre d'annonces de chaque onglet. */
  protected readonly phraseNombres = computed(() => {
    const stats = this.q()?.stats;
    return stats ? this.nombres(stats.mois.count, stats.nuit.count) : null;
  });
  protected readonly mediane = computed(() => {
    const m = this.q()?.stats?.mois.median ?? null;
    return m === null ? null : prix(m, this.locale);
  });
  /** Le nom du quartier de rattachement : la liste des quartiers, sinon les voisins ; inconnu, la phrase n'est pas montrée. */
  protected readonly nomParent = computed(() => {
    const q = this.q();
    if (!q?.parent) {
      return null;
    }
    return this.referentiel.nomQuartier(this.ville(), q.parent) ?? q.neighbors.find((v) => v.slug === q.parent)?.name ?? null;
  });

  constructor() {
    effect(() => {
      const q = this.q();
      if (!q) {
        return;
      }
      const parent = this.nomParent();
      const deuxieme = this.phraseNombres() ?? (parent ? $localize`:@@quartier.rattacheSeo:Ce quartier est compté avec ${parent}:parent: sur la carte.` : null);
      const description = deuxieme ? `${this.phraseTypes()} ${deuxieme}` : this.phraseTypes();
      const titre = this.titre();
      const chemin = `/${this.ville()}/${q.slug}`;
      untracked(() => this.seo.definir({ titre, description, chemin }));
    });
  }

  protected nombreOnglet(periode: Periode): string | null {
    const tabs = this.resultats()?.meta.tabs;
    return tabs ? nombre(tabs[periode], this.locale) : null;
  }

  /** « 14 annonces au mois et 2 à la nuit pour l'instant. » : six morceaux et une phrase, pour la page comme pour Google. */
  private nombres(mois: number, nuit: number): string {
    const n = (v: number) => nombre(v, this.locale);
    const auMois =
      mois === 0
        ? $localize`:@@quartier.mois.aucune:Aucune annonce au mois`
        : mois === 1
          ? $localize`:@@quartier.mois.une:1 annonce au mois`
          : $localize`:@@quartier.mois.plusieurs:${n(mois)}:nombre: annonces au mois`;
    const aLaNuit =
      nuit === 0
        ? $localize`:@@quartier.nuit.aucune:aucune à la nuit`
        : nuit === 1
          ? $localize`:@@quartier.nuit.une:1 à la nuit`
          : $localize`:@@quartier.nuit.plusieurs:${n(nuit)}:nombre: à la nuit`;
    return $localize`:@@quartier.nombres:${auMois}:auMois: et ${aLaNuit}:aLaNuit: pour l'instant.`;
  }
}
