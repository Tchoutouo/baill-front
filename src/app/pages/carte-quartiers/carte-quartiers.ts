import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID, output } from '@angular/core';
import { Periode, Quartier } from '../../api/modeles';
import { EcranService } from '../../commun/ecran';
import { CADRE_ETROIT, CADRE_LARGE, largeurPastille, TextePastille, textePastille } from '../../regles/carte';
import { prix } from '../../regles/prix';
import { FondYaounde } from './fond-yaounde';

/** Une pastille, prête à dessiner : (x, y) est son centre, au-dessus du nom du quartier. */
interface Pastille extends TextePastille {
  slug: string;
  x: number;
  y: number;
  choisie: boolean;
  largeur: number;
  libelle: string;
}

/**
 * La carte des quartiers : le fond de la ville, le nom de chaque quartier, et une pastille (prix médian de l'onglet, ou
 * nombre d'annonces sous 5) sur ceux qui ont des annonces. Toucher une pastille choisit le quartier ; la toucher de
 * nouveau l'enlève. Les pastilles sont des boutons, au clavier aussi.
 */
@Component({
  selector: 'bn-carte-quartiers',
  imports: [FondYaounde],
  templateUrl: './carte-quartiers.html',
  styleUrl: './carte-quartiers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarteQuartiers {
  readonly quartiers = input.required<Quartier[]>();
  readonly periode = input.required<Periode>();
  readonly choisi = input<string | null>(null);
  /** Le slug du quartier touché, ou null pour enlever le quartier choisi. */
  readonly choisir = output<string | null>();

  private readonly locale = inject(LOCALE_ID);
  private readonly ecran = inject(EcranService);

  protected readonly cadre = computed(() => (this.ecran.large() ? CADRE_LARGE : CADRE_ETROIT));
  protected readonly ratio = computed(() => (this.ecran.large() ? 'xMidYMid meet' : 'xMidYMin meet'));

  protected readonly noms = computed(() =>
    this.quartiers().flatMap((q) => (q.map === null ? [] : [{ slug: q.slug, nom: q.name, x: q.map.x, y: q.map.y }])),
  );

  protected readonly pastilles = computed<Pastille[]>(() => {
    const periode = this.periode();
    const choisi = this.choisi();
    return this.quartiers().flatMap((q) => {
      const t = textePastille(q.stats?.[periode], this.locale);
      if (q.map === null || t === null) {
        return [];
      }
      const choisie = q.slug === choisi;
      // La pastille choisie, plus haute et munie d'une pointe, monte un peu pour que la pointe tombe au-dessus du nom.
      const y = q.map.y - (choisie ? 36 : 24);
      return [{ ...t, slug: q.slug, x: q.map.x, y, choisie, largeur: largeurPastille(t.texte, choisie), libelle: this.libelle(q, t, periode) }];
    });
  });

  protected toucher(slug: string): void {
    this.choisir.emit(slug === this.choisi() ? null : slug);
  }

  /** Espace : comme un bouton, sans faire défiler la page. */
  protected espace(e: Event, slug: string): void {
    e.preventDefault();
    this.toucher(slug);
  }

  private libelle(q: Quartier, t: TextePastille, periode: Periode): string {
    const nom = q.name;
    const stats = q.stats![periode];
    if (t.genre === 'nombre') {
      return stats.count === 1
        ? $localize`:@@carte.uneAnnonce:${nom}:nom:\u00a0: 1 annonce`
        : $localize`:@@carte.annonces:${nom}:nom:\u00a0: ${t.texte}:nombre: annonces`;
    }
    const montant = prix(stats.median!, this.locale);
    return periode === 'mois'
      ? $localize`:@@carte.loyerMedian:${nom}:nom:\u00a0: loyer médian ${montant}:prix: par mois`
      : $localize`:@@carte.prixMedian:${nom}:nom:\u00a0: prix médian ${montant}:prix: par nuit`;
  }
}
