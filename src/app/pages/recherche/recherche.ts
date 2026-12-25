import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  LOCALE_ID,
  RESPONSE_INIT,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { erreurDepuis, estIndisponible } from '../../api/erreurs';
import { FiltreRetirable, Filtres, PageRecherche, Periode } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { Seo } from '../../commun/seo.service';
import { cleEtiquette, Etiquette, etiquettes, sansEtiquette, sansFiltre, titreRecherche } from '../../regles/etiquettes';
import { Recherche as Criteres, paramsDepuisRecherche, rechercheDepuisParams } from '../../regles/filtres-url';
import { nombre } from '../../regles/prix';
import { quartiersPopulaires } from '../../regles/quartiers';
import { CarteAnnonce } from '../../ui/carte-annonce/carte-annonce';
import { Feuille } from '../../ui/feuille/feuille';
import { Icone } from '../../ui/icone/icone';
import { Pagination } from '../../ui/pagination/pagination';
import { ChampRecherche } from './champ-recherche';
import { PanneauFiltres, SectionFiltres } from './panneau-filtres';

/** Les filtres que la recherche vide propose de retirer, dans l'ordre des étiquettes. */
const RETIRABLES: readonly FiltreRetirable[] = ['type', 'meuble', 'quartier', 'min', 'max', 'equipements'];

/**
 * Les résultats : la phrase, ce qui en a été compris (les étiquettes), les deux onglets, la liste et sa pagination,
 * la recherche vide et l'API en panne. Tout part de l'adresse ; chaque changement passe par une nouvelle adresse.
 */
@Component({
  selector: 'bn-recherche',
  imports: [RouterLink, ChampRecherche, CarteAnnonce, Pagination, Feuille, PanneauFiltres, Icone],
  templateUrl: './recherche.html',
  styleUrl: './recherche.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Recherche {
  private readonly api = inject(AnnoncesApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly document = inject(DOCUMENT);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  /** Fourni seulement par le serveur de rendu. */
  private readonly reponse = inject(RESPONSE_INIT, { optional: true });

  private readonly parametres = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });
  protected readonly recherche = computed(() => rechercheDepuisParams(this.parametres()));
  protected readonly periode = computed(() => this.recherche().filtres.periode);

  /** Ce que l'API reçoit : une nouvelle phrase ou une partie non comprise retirée ne relancent pas la recherche. */
  private readonly criteres = computed(() => ({ filtres: this.recherche().filtres, page: this.recherche().page }), {
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });

  protected readonly resultats = rxResource({
    params: this.criteres,
    stream: ({ params }) => this.api.rechercher(params.filtres, params.page).pipe(tap({ error: (e: unknown) => this.signalerPanne(e) })),
  });

  /** La page affichée : pendant le chargement suivant, la précédente reste à l'écran. */
  protected readonly page = linkedSignal<{ valeur: PageRecherche | undefined; chargement: boolean }, PageRecherche | undefined>({
    source: () => ({ valeur: this.resultats.hasValue() ? this.resultats.value() : undefined, chargement: this.resultats.isLoading() }),
    computation: (s, precedent) => s.valeur ?? (s.chargement ? precedent?.value : undefined),
  });
  protected readonly enPanne = computed(() => this.resultats.status() === 'error');

  protected readonly etiquettes = computed(() => etiquettes(this.recherche(), this.referentiel, this.locale));
  protected readonly nombreFiltres = computed(() => this.etiquettes().filter((e) => e.cle !== 'nc').length);
  protected readonly titre = computed(() => titreRecherche(this.recherche(), (slug) => this.referentiel.nomQuartier(slug)));

  /** Une partie de la phrase n'a pas été comprise et aucun quartier n'est choisi : les quartiers les plus fournis. */
  protected readonly raccourcis = computed(() => {
    const r = this.recherche();
    return r.nc !== null && r.filtres.quartier.length === 0 ? quartiersPopulaires(this.referentiel.quartiers()) : [];
  });

  protected readonly dates = computed(() => {
    const f = this.recherche().filtres;
    return f.periode === 'nuit' && f.arrivee !== null && f.depart !== null ? { arrivee: f.arrivee, depart: f.depart } : null;
  });

  /** Recherche vide : un bouton par filtre dont le retrait donnerait des annonces. */
  protected readonly sansFiltres = computed(() => {
    const sans = this.page()?.meta.without_filter;
    if (!sans) {
      return [];
    }
    const liste = this.etiquettes();
    return RETIRABLES.filter((cle) => (sans[cle] ?? 0) > 0)
      .map((cle) => {
        const n = sans[cle]!;
        const textes = liste.filter((e) => e.cle === cleEtiquette(cle)).map((e) => e.texte);
        return { cle, n, nombre: nombre(n, this.locale), textes: textes.join(', ') };
      })
      .filter((s) => s.textes !== '');
  });

  protected readonly voisins = computed(() => {
    const v = this.page()?.meta.neighbors;
    return v && v.data.length > 0 ? { noms: v.quartiers.map((q) => q.name).join(', '), cartes: v.data } : null;
  });

  protected readonly feuilleOuverte = signal(false);
  protected readonly section = signal<SectionFiltres | null>(null);
  private readonly feuille = viewChild.required(Feuille);

  protected readonly titreFiltres = $localize`:@@filtres.titre:Filtres`;
  protected readonly tailles = '(min-width: 900px) 320px, calc(100vw - 28px)';

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.definir({ titre: this.titre(), chemin: '/recherche', indexer: false }));
    // Les noms des équipements, pour leurs étiquettes : demandés seulement si l'adresse en filtre.
    effect(() => {
      if (this.recherche().filtres.equipements.length > 0) {
        untracked(() => this.referentiel.chargerEquipements());
      }
    });
  }

  protected formater(n: number): string {
    return nombre(n, this.locale);
  }

  protected nombreOnglet(periode: Periode): string | null {
    const tabs = this.page()?.meta.tabs;
    return tabs ? nombre(tabs[periode], this.locale) : null;
  }

  /** Les paramètres d'un onglet : mêmes filtres, même phrase, page 1. */
  protected lienOnglet(periode: Periode): Record<string, string> {
    const r = this.recherche();
    return paramsDepuisRecherche({ ...r, filtres: { ...r.filtres, periode }, page: 1 });
  }

  protected libelleRetirer(e: Etiquette): string {
    return $localize`:@@recherche.retirer:Retirer le filtre ${e.texte}:filtre:`;
  }

  protected sectionDe(e: Etiquette): SectionFiltres | null {
    switch (e.cle) {
      case 'min':
      case 'max':
        return 'prix';
      case 'nc':
        return null;
      default:
        return e.cle;
    }
  }

  protected retirer(e: Etiquette): void {
    this.aller(sansEtiquette(this.recherche(), e));
  }

  protected retirerFiltre(cle: FiltreRetirable): void {
    this.aller(sansFiltre(this.recherche(), cle));
  }

  protected ajouterQuartier(slug: string): void {
    const r = this.recherche();
    this.aller({ ...r, filtres: { ...r.filtres, quartier: [...r.filtres.quartier, slug] }, page: 1 });
  }

  protected ouvrirFiltres(section: SectionFiltres | null): void {
    this.section.set(section);
    this.feuilleOuverte.set(true);
    this.feuille().ouvrir();
  }

  protected appliquer(filtres: Filtres): void {
    this.feuille().fermer();
    this.aller({ ...this.recherche(), filtres, page: 1 });
  }

  private aller(r: Criteres): void {
    void this.router
      .navigate(['/recherche'], { queryParams: paramsDepuisRecherche(r) })
      .then(() => afterNextRender(() => this.garderLeFocus(), { injector: this.injector }));
  }

  /**
   * Le bouton utilisé (une croix, une étiquette changée, « Sans… », un raccourci) disparaît avec la nouvelle adresse :
   * le focus revient au bouton des filtres visible, au lieu de retomber en haut de la page.
   */
  private garderLeFocus(): void {
    const actif = this.document.activeElement;
    if (actif !== null && actif !== this.document.body && actif.isConnected) {
      return;
    }
    const large = this.document.defaultView?.matchMedia?.('(min-width: 900px)').matches ?? false;
    this.hote.nativeElement.querySelector<HTMLElement>(large ? '.plus' : '.filtres')?.focus();
  }

  /** Sur le serveur, une API arrêtée ou trop lente donne un 503 : jamais un 200 avec une page vide. */
  private signalerPanne(e: unknown): void {
    if (this.reponse && estIndisponible(erreurDepuis(e))) {
      this.reponse.status = 503;
    }
  }
}
