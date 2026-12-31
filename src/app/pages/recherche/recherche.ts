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
import { signalerPanne } from '../../commun/panne-serveur';
import { Carte, FiltreRetirable, Filtres, PageRecherche, Periode } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { EcranService } from '../../commun/ecran';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { Seo } from '../../commun/seo.service';
import { cleEtiquette, Etiquette, etiquettes, NomsReferentiel, sansEtiquette, sansFiltre, titreRecherche } from '../../regles/etiquettes';
import { changerVille, Recherche as Criteres, paramsDepuisRecherche, paramsVille, rechercheDepuisParams } from '../../regles/filtres-url';
import { nombre } from '../../regles/prix';
import { quartiersPopulaires } from '../../regles/quartiers';
import { CarteAnnonce } from '../../ui/carte-annonce/carte-annonce';
import { ChoixVille } from '../../ui/choix-ville/choix-ville';
import { CarteQuartiers } from '../carte-quartiers/carte-quartiers';
import { Feuille } from '../../ui/feuille/feuille';
import { Icone } from '../../ui/icone/icone';
import { Pagination } from '../../ui/pagination/pagination';
import { ChampRecherche } from './champ-recherche';
import { PanneauFiltres, SectionFiltres } from './panneau-filtres';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';

interface PanneauQuartier {
  nom: string;
  chargement: boolean;
  total: number;
  nombre: string;
  premiere: Carte | null;
}

/** Les filtres que la recherche vide propose de retirer, dans l'ordre des étiquettes. */
const RETIRABLES: readonly FiltreRetirable[] = ['type', 'meuble', 'quartier', 'min', 'max', 'equipements'];

/**
 * Les résultats : la phrase, ce qui en a été compris (les étiquettes), les deux onglets, la liste et sa pagination,
 * la recherche vide et l'API en panne. Tout part de l'adresse ; chaque changement passe par une nouvelle adresse.
 */
@Component({
  selector: 'bn-recherche',
  imports: [RouterLink, ChampRecherche, ChoixVille, CarteAnnonce, CarteQuartiers, Pagination, Feuille, PanneauFiltres, Icone],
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
  private readonly ecran = inject(EcranService);
  private readonly villeChoisie = inject(VilleChoisie);
  /** Fourni seulement par le serveur de rendu. */
  private readonly reponse = inject(RESPONSE_INIT, { optional: true });

  private readonly parametres = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });
  private readonly rechercheDeLAdresse = computed(() => rechercheDepuisParams(this.parametres()));
  /** Une ville de l'adresse que la liste ne connaît pas (lien ancien, faute de frappe, ville fermée) : la recherche de Yaoundé. */
  private readonly villeInconnue = computed(() => {
    const ville = this.rechercheDeLAdresse().filtres.ville;
    const villes = this.referentiel.villes();
    return villes.length > 0 && !villes.some((v) => v.slug === ville);
  });
  protected readonly recherche = computed(() =>
    this.villeInconnue() ? changerVille(this.rechercheDeLAdresse(), VILLE_PAR_DEFAUT) : this.rechercheDeLAdresse(),
  );
  protected readonly periode = computed(() => this.recherche().filtres.periode);
  /** La ville de l'adresse : elle fait foi, la ville retenue la suit. */
  protected readonly ville = computed(() => this.recherche().filtres.ville);
  protected readonly nomVille = computed(() => this.referentiel.nomVille(this.ville()));

  /**
   * Ce que l'API reçoit : une nouvelle phrase ou une partie non comprise retirée ne relancent pas la recherche.
   * Une autre ville que Yaoundé attend la liste des villes, qui dira si elle existe (sinon l'API répondrait 422).
   */
  private readonly criteres = computed(
    () => {
      const r = this.recherche();
      return r.filtres.ville !== VILLE_PAR_DEFAUT && !this.referentiel.villesVenues() ? undefined : { filtres: r.filtres, page: r.page };
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );

  protected readonly resultats = rxResource({
    params: this.criteres,
    stream: ({ params }) => this.api.rechercher(params.filtres, params.page).pipe(tap({ error: (e: unknown) => signalerPanne(this.reponse, e) })),
  });

  /** La page affichée : pendant le chargement suivant, la précédente reste à l'écran. */
  protected readonly page = linkedSignal<{ valeur: PageRecherche | undefined; chargement: boolean }, PageRecherche | undefined>({
    source: () => ({ valeur: this.resultats.hasValue() ? this.resultats.value() : undefined, chargement: this.resultats.isLoading() }),
    computation: (s, precedent) => s.valeur ?? (s.chargement ? precedent?.value : undefined),
  });
  protected readonly enPanne = computed(() => this.resultats.status() === 'error');

  /** Les noms des quartiers de la ville de la recherche et des équipements, pour les étiquettes. */
  private readonly noms: NomsReferentiel = {
    nomQuartier: (slug) => this.referentiel.nomQuartier(this.ville(), slug),
    libelleEquipement: (code) => this.referentiel.libelleEquipement(code),
  };

  protected readonly etiquettes = computed(() => etiquettes(this.recherche(), this.noms, this.locale));
  protected readonly nombreFiltres = computed(() => this.etiquettes().filter((e) => e.cle !== 'nc').length);
  protected readonly titre = computed(() =>
    titreRecherche(this.recherche(), (slug) => this.referentiel.nomQuartier(this.ville(), slug), this.nomVille()),
  );

  /** Une partie de la phrase n'a pas été comprise et aucun quartier n'est choisi : les quartiers les plus fournis. */
  protected readonly raccourcis = computed(() => {
    const r = this.recherche();
    return r.nc !== null && r.filtres.quartier.length === 0 ? quartiersPopulaires(this.referentiel.quartiersDe(this.ville())()) : [];
  });

  protected readonly dates = computed(() => {
    const f = this.recherche().filtres;
    return f.periode === 'nuit' && f.arrivee !== null && f.depart !== null ? { arrivee: f.arrivee, depart: f.depart } : null;
  });

  /** Aucune annonce dans la ville, quelle que soit la période, et aucun filtre posé : la ville n'en a pas encore. */
  protected readonly villeSansAnnonce = computed(() => {
    const p = this.page();
    return p !== undefined && p.meta.total === 0 && p.meta.tabs.mois === 0 && p.meta.tabs.nuit === 0 && this.nombreFiltres() === 0;
  });

  /** « Voir toutes les annonces » : celles de l'onglet, dans la ville. */
  protected readonly lienTout = computed(() => ({ ...paramsVille(this.ville()), periode: this.periode() }));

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

  /** Les quartiers qui ont une place sur la carte ; aucun dans une ville sans carte. */
  protected readonly quartiersCarte = computed(() => {
    const ville = this.ville();
    return this.referentiel.ville(ville)?.has_map === true ? this.referentiel.quartiersCarteDe(ville)() : [];
  });

  /** Au téléphone, la liste ou la carte ; sur ordinateur les deux sont côte à côte. */
  protected readonly vue = signal<'liste' | 'carte'>('liste');

  /** Le quartier mis en avant sur la carte : celui du filtre, s'il est seul et sur la carte. */
  protected readonly choisi = computed(() => {
    const quartiers = this.recherche().filtres.quartier;
    return quartiers.length === 1 && this.quartiersCarte().some((q) => q.slug === quartiers[0]) ? quartiers[0] : null;
  });

  /**
   * Le panneau du quartier choisi, sous la carte du téléphone, seulement quand la carte est affichée : le nombre et la
   * première annonce viennent des résultats de la recherche, ceux que la liste montrera.
   */
  protected readonly panneau = computed<PanneauQuartier | null>(() => {
    const slug = this.choisi();
    if (slug === null || this.vue() !== 'carte' || this.enPanne()) {
      return null;
    }
    const nom = this.referentiel.nomQuartier(this.ville(), slug) ?? slug;
    if (this.resultats.isLoading() || !this.resultats.hasValue()) {
      return { nom, chargement: true, total: 0, nombre: '', premiere: null };
    }
    const p = this.resultats.value();
    return { nom, chargement: false, total: p.meta.total, nombre: this.formater(p.meta.total), premiere: p.data[0] ?? null };
  });

  protected readonly feuilleOuverte = signal(false);
  protected readonly section = signal<SectionFiltres | null>(null);
  private readonly feuille = viewChild.required(Feuille);

  protected readonly titreFiltres = $localize`:@@filtres.titre:Filtres`;
  protected readonly tailles = '(min-width: 900px) 320px, calc(100vw - 28px)';

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.definir({ titre: this.titre(), chemin: '/recherche', indexer: false }));
    // La ville affichée devient la ville retenue : l'accueil, le pied de page et la publication la reprendront.
    effect(() => {
      const ville = this.ville();
      if (ville === VILLE_PAR_DEFAUT || this.referentiel.villesVenues()) {
        untracked(() => this.villeChoisie.choisir(ville));
      }
    });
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

  /** Une autre ville : même période, sans quartier ni phrase, page 1. */
  protected changerDeVille(slug: string): void {
    if (slug !== this.ville()) {
      this.aller(changerVille(this.recherche(), slug));
    }
  }

  protected ajouterQuartier(slug: string): void {
    const r = this.recherche();
    this.aller({ ...r, filtres: { ...r.filtres, quartier: [...r.filtres.quartier, slug] }, page: 1 });
  }

  /** Toucher un quartier sur la carte remplace le filtre de quartier ; toucher le quartier choisi l'enlève. */
  protected choisir(slug: string | null): void {
    const r = this.recherche();
    this.aller({ ...r, filtres: { ...r.filtres, quartier: slug === null ? [] : [slug] }, page: 1 });
  }

  protected basculer(): void {
    this.vue.update((v) => (v === 'carte' ? 'liste' : 'carte'));
  }

  /** Le bouton du panneau : retour à la liste, le focus sur sa première ligne (le nombre, ou la recherche vide). */
  protected voirListe(): void {
    this.vue.set('liste');
    afterNextRender(() => this.hote.nativeElement.querySelector<HTMLElement>('.liste .nombre, .liste .titre-vide')?.focus(), {
      injector: this.injector,
    });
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
    this.hote.nativeElement.querySelector<HTMLElement>(this.ecran.large() ? '.plus' : '.filtres')?.focus();
  }
}
