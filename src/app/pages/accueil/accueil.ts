import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, PLATFORM_ID, Signal, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { Carte, Periode } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { HorsLigneService } from '../../commun/hors-ligne.service';
import { Seo } from '../../commun/seo.service';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { FILTRES_VIDES, paramsVille } from '../../regles/filtres-url';
import { quartiersPopulaires } from '../../regles/quartiers';
import { CarteInstaller } from '../../ui/carte-installer/carte-installer';
import { ChoixVille } from '../../ui/choix-ville/choix-ville';
import { Icone } from '../../ui/icone/icone';
import { Rangee } from '../../ui/rangee/rangee';
import { ChampRecherche } from '../recherche/champ-recherche';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';

/**
 * L'accueil : la recherche, les quartiers, les deux rangées, le bandeau de la visite gratuite, l'encadré des bailleurs
 * et, sur téléphone, la carte « Installer ». Sans connexion, les dernières annonces consultées remplacent les rangées.
 */
@Component({
  selector: 'bn-accueil',
  imports: [RouterLink, ChampRecherche, ChoixVille, Rangee, CarteInstaller, Icone],
  templateUrl: './accueil.html',
  styleUrl: './accueil.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accueil {
  private readonly api = inject(AnnoncesApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly horsLigne = inject(HorsLigneService);
  private readonly villeChoisie = inject(VilleChoisie);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));

  /** La ville retenue ; Yaoundé si elle n'est plus parmi les villes ouvertes. */
  protected readonly ville = computed(() => {
    const slug = this.villeChoisie.slug();
    const villes = this.referentiel.villes();
    return villes.length > 0 && !villes.some((v) => v.slug === slug) ? VILLE_PAR_DEFAUT : slug;
  });
  protected readonly quartiers = computed(() => quartiersPopulaires(this.referentiel.quartiersDe(this.ville())()));
  /** La ville dans les liens vers la recherche : null (pas écrite) pour Yaoundé. */
  protected readonly villeDuLien = computed(() => (this.ville() === VILLE_PAR_DEFAUT ? null : this.ville()));
  protected readonly paramsNuit = computed(() => ({ ...paramsVille(this.ville()), periode: 'nuit' }));
  protected readonly paramsMois = computed(() => ({ ...paramsVille(this.ville()), periode: 'mois' }));
  protected readonly nuit = this.rangee('nuit');
  protected readonly mois = this.rangee('mois');
  /** Dans le navigateur, quand les deux rangées échouent : les fiches gardées pour être relues sans connexion. */
  protected readonly consultees = computed<Carte[]>(() => (this.navigateur && this.nuit() === null && this.mois() === null ? this.horsLigne.liste() : []));
  protected readonly barreVisible = signal(false);

  private readonly champ = viewChild.required(ChampRecherche);
  private readonly hoteChamp = viewChild.required(ChampRecherche, { read: ElementRef });

  constructor() {
    inject(Seo).definir({
      titre: $localize`:@@accueil.seo.titre:Location de chambres, studios et meublés au Cameroun`,
      description: $localize`:@@accueil.seo.description:Chambres, studios, appartements et meublés à louer à Yaoundé, Douala et dans les autres villes du Cameroun, au mois ou à la nuit. Annonces relues par notre équipe ; la visite est toujours gratuite.`,
      chemin: '/',
    });

    // La barre compacte du téléphone : seulement dans le navigateur, quand le champ principal est sorti par le haut.
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        return;
      }
      const observateur = new IntersectionObserver(([entree]) => {
        this.barreVisible.set(!entree.isIntersecting && entree.boundingClientRect.bottom <= 0);
      });
      observateur.observe(this.hoteChamp().nativeElement);
      destroyRef.onDestroy(() => observateur.disconnect());
    });
  }

  protected choisirVille(slug: string): void {
    this.villeChoisie.choisir(slug);
  }

  /** Remonte en haut de la page et place le focus dans le champ. */
  protected remonter(): void {
    const sansMouvement = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: sansMouvement ? 'auto' : 'smooth' });
    this.champ().focaliser();
  }

  /**
   * Les 10 annonces les plus récentes d'une période dans la ville ; null si elles ne se chargent pas (la rangée est
   * alors masquée), vide pendant le chargement.
   */
  private rangee(periode: Periode): Signal<Carte[] | null> {
    const ressource = rxResource({
      params: () => ({ ...FILTRES_VIDES, ville: this.ville(), periode }),
      stream: ({ params }) => this.api.rechercher(params, 1, 10).pipe(map((p) => (Array.isArray(p?.data) ? p.data : []))),
    });
    return computed(() => (ressource.status() === 'error' ? null : ressource.hasValue() ? ressource.value() : []));
  }
}
