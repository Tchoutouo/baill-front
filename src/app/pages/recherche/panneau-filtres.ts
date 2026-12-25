import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FieldTree, form, FormField, validate } from '@angular/forms/signals';
import { Filtres, TypeLogement } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { NUITS_MAX, nuitsEntre } from '../../regles/calcul';
import { nomMeuble, nomType } from '../../regles/etiquettes';
import { FILTRES_VIDES } from '../../regles/filtres-url';
import { Icone } from '../../ui/icone/icone';
import { iconeEquipement } from '../../ui/icone/icones';

export type SectionFiltres = 'type' | 'meuble' | 'quartier' | 'prix' | 'dates' | 'equipement';

/** Les filtres tels que le formulaire les tient : du texte pour les champs, '' pour « Tous » et « Peu importe ». */
interface ModeleFiltres {
  type: TypeLogement | '';
  meuble: '' | '1' | '0';
  quartier: string[];
  min: string;
  max: string;
  arrivee: string;
  depart: string;
  equipements: string[];
}

/** Le plafond des prix accepté par l'API. */
const PRIX_MAX = 100_000_000;
const TYPES: readonly TypeLogement[] = ['chambre', 'studio', 'appartement', 'maison'];

function versModele(f: Filtres): ModeleFiltres {
  return {
    type: f.type ?? '',
    meuble: f.meuble === null ? '' : f.meuble ? '1' : '0',
    quartier: [...f.quartier],
    min: f.min === null ? '' : String(f.min),
    max: f.max === null ? '' : String(f.max),
    arrivee: f.arrivee ?? '',
    depart: f.depart ?? '',
    equipements: [...f.equipements],
  };
}

/** Un montant tapé, avec ou sans espaces ni points ; vide : pas de filtre ; au-delà du plafond de l'API : le plafond. */
function montant(texte: string): number | null {
  const chiffres = texte.replace(/\D/g, '');
  return chiffres === '' ? null : Math.min(Number(chiffres), PRIX_MAX);
}

/** Pour chercher un quartier sans tenir compte des accents ni des majuscules. */
function sansAccents(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}

let suivant = 0;

/**
 * Le panneau des filtres, dans la feuille des résultats. Il part des filtres de l'adresse et n'émet que des filtres
 * valides ; l'onglet (au mois, à la nuit) ne s'y change pas.
 */
@Component({
  selector: 'bn-panneau-filtres',
  imports: [FormField, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './panneau-filtres.html',
  styleUrl: './panneau-filtres.css',
})
export class PanneauFiltres {
  readonly filtres = input.required<Filtres>();
  /** La section qui reçoit le focus à l'ouverture ; null : aucune. */
  readonly section = input<SectionFiltres | null>(null);
  readonly appliquer = output<Filtres>();

  protected readonly referentiel = inject(ReferentielService);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly id = `filtres-${++suivant}`;
  protected readonly types = TYPES.map((valeur) => ({ valeur, nom: nomType(valeur) }));
  protected readonly choixMeuble = [
    { valeur: '1', nom: nomMeuble(true) },
    { valeur: '0', nom: nomMeuble(false) },
  ];
  protected readonly icone = iconeEquipement;

  protected readonly modele = linkedSignal(() => versModele(this.filtres()));
  protected readonly f = form(this.modele, (p) => {
    validate(p.max, ({ value, valueOf }) => {
      const min = montant(valueOf(p.min));
      const max = montant(value());
      return min !== null && max !== null && max < min
        ? { kind: 'ordre', message: $localize`:@@filtres.erreurPrix:Le maximum doit dépasser le minimum.` }
        : null;
    });
    validate(p.arrivee, ({ value, valueOf }) =>
      this.nuit() && value() === '' && valueOf(p.depart) !== ''
        ? { kind: 'arrivee', message: $localize`:@@filtres.erreurArrivee:Choisissez aussi la date d'arrivée.` }
        : null,
    );
    validate(p.depart, ({ value, valueOf }) => {
      const arrivee = valueOf(p.arrivee);
      const depart = value();
      if (!this.nuit() || arrivee === '') {
        return null;
      }
      if (depart === '') {
        return { kind: 'depart', message: $localize`:@@filtres.erreurDepart:Choisissez aussi la date de départ.` };
      }
      const nuits = nuitsEntre(arrivee, depart);
      if (!(nuits >= 1)) {
        return { kind: 'ordre', message: $localize`:@@filtres.erreurOrdre:La date de départ doit suivre celle d'arrivée.` };
      }
      return nuits > NUITS_MAX ? { kind: 'duree', message: $localize`:@@filtres.erreurDuree:${NUITS_MAX}:max: nuits au plus.` } : null;
    });
  });

  /** Après un premier essai d'envoi, toutes les erreurs se montrent ; avant, seulement celles des champs quittés. */
  private readonly essai = signal(false);
  protected readonly nuit = computed(() => this.filtres().periode === 'nuit');
  protected readonly rechercheQuartier = signal('');

  protected readonly quartiers = computed(() =>
    [...this.referentiel.quartiers()].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((q) => ({ slug: q.slug, nom: q.name, cle: sansAccents(q.name) })),
  );
  private readonly cleRecherche = computed(() => sansAccents(this.rechercheQuartier().trim()));

  constructor() {
    this.referentiel.chargerEquipements();
    afterNextRender(() => this.focaliserSection());
  }

  protected visible(cle: string): boolean {
    return cle.includes(this.cleRecherche());
  }

  protected coche(liste: 'quartier' | 'equipements', valeur: string): boolean {
    return this.modele()[liste].includes(valeur);
  }

  protected basculer(liste: 'quartier' | 'equipements', valeur: string): void {
    this.modele.update((m) => {
      const valeurs = m[liste];
      return { ...m, [liste]: valeurs.includes(valeur) ? valeurs.filter((v) => v !== valeur) : [...valeurs, valeur] };
    });
  }

  /** L'erreur à montrer sous un champ, ou null. */
  protected erreur(champ: FieldTree<string>): string | null {
    const etat = champ();
    if (!etat.invalid() || !(etat.touched() || this.essai())) {
      return null;
    }
    return etat.errors()[0]?.message ?? null;
  }

  protected voir(e: Event): void {
    e.preventDefault();
    this.essai.set(true);
    const enErreur = [this.f.max, this.f.arrivee, this.f.depart].find((champ) => champ().invalid());
    if (enErreur) {
      enErreur().focusBoundControl();
      return;
    }
    this.appliquer.emit(this.choisis());
  }

  protected effacer(): void {
    this.appliquer.emit({ ...FILTRES_VIDES, periode: this.filtres().periode });
  }

  private choisis(): Filtres {
    const m = this.modele();
    const f = this.filtres();
    return {
      periode: f.periode,
      type: m.type === '' ? null : m.type,
      meuble: m.meuble === '' ? null : m.meuble === '1',
      quartier: m.quartier,
      min: montant(m.min),
      max: montant(m.max),
      equipements: m.equipements,
      // Au mois, les dates ne se montrent pas : celles de l'adresse restent telles quelles.
      arrivee: this.nuit() ? m.arrivee || null : f.arrivee,
      depart: this.nuit() ? m.depart || null : f.depart,
    };
  }

  private focaliserSection(): void {
    const section = this.section();
    const bloc = section ? this.hote.nativeElement.querySelector(`[data-section="${section}"]`) : null;
    const cible = bloc?.querySelector<HTMLInputElement>('input[type="radio"]:checked') ?? bloc?.querySelector<HTMLInputElement>('input');
    cible?.focus();
  }
}
