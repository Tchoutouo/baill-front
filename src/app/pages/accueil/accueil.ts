import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, Signal, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { Carte, Periode } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { Seo } from '../../commun/seo.service';
import { FILTRES_VIDES } from '../../regles/filtres-url';
import { quartiersPopulaires } from '../../regles/quartiers';
import { Icone } from '../../ui/icone/icone';
import { Rangee } from '../../ui/rangee/rangee';
import { ChampRecherche } from '../recherche/champ-recherche';

/** L'accueil : la recherche, les quartiers, les deux rangées, le bandeau de la visite gratuite et l'encadré des bailleurs. */
@Component({
  selector: 'bn-accueil',
  imports: [RouterLink, ChampRecherche, Rangee, Icone],
  templateUrl: './accueil.html',
  styleUrl: './accueil.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accueil {
  private readonly api = inject(AnnoncesApi);
  private readonly referentiel = inject(ReferentielService);

  protected readonly quartiers = computed(() => quartiersPopulaires(this.referentiel.quartiers()));
  protected readonly nuit = this.rangee('nuit');
  protected readonly mois = this.rangee('mois');
  protected readonly barreVisible = signal(false);

  private readonly champ = viewChild.required(ChampRecherche);
  private readonly hoteChamp = viewChild.required(ChampRecherche, { read: ElementRef });

  constructor() {
    inject(Seo).definir({
      titre: $localize`:@@accueil.seo.titre:Location de chambres, studios et meublés à Yaoundé`,
      description: $localize`:@@accueil.seo.description:Chambres, studios, appartements et meublés à louer à Yaoundé, au mois ou à la nuit. Annonces relues par notre équipe ; la visite est toujours gratuite.`,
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

  /** Remonte en haut de la page et place le focus dans le champ. */
  protected remonter(): void {
    const sansMouvement = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: sansMouvement ? 'auto' : 'smooth' });
    this.champ().focaliser();
  }

  /** Les 10 annonces les plus récentes d'une période ; une rangée qui ne se charge pas reste vide, donc masquée. */
  private rangee(periode: Periode): Signal<Carte[]> {
    return toSignal(
      this.api.rechercher({ ...FILTRES_VIDES, periode }, 1, 10).pipe(
        map((p) => (Array.isArray(p?.data) ? p.data : [])),
        catchError(() => of<Carte[]>([])),
      ),
      { initialValue: [] },
    );
  }
}
