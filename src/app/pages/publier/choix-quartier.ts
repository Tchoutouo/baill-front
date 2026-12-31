import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { ReferentielService } from '../../api/referentiel.service';
import { ordreAlphabetique, sansAccents } from '../../regles/quartiers';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';

interface Entree {
  slug: string;
  nom: string;
  cle: string;
}

let suivant = 0;

/**
 * Le quartier, pris dans la liste du référentiel : un champ de recherche (sans tenir compte des accents) au-dessus de
 * la liste, que l'on parcourt aux flèches et où Entrée choisit. Taper le nom complet le choisit aussi.
 */
@Component({
  selector: 'bn-choix-quartier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input
      #champ
      [id]="idChamp()"
      type="text"
      role="combobox"
      autocomplete="off"
      autocapitalize="words"
      enterkeyhint="done"
      aria-autocomplete="list"
      aria-expanded="true"
      [attr.aria-controls]="idListe"
      [attr.aria-activedescendant]="actif() ? idListe + '-' + actif() : null"
      [attr.aria-invalid]="decrit() ? true : null"
      [attr.aria-describedby]="decrit()"
      placeholder="Chercher un quartier"
      i18n-placeholder="@@publier.chercherQuartier"
      [value]="recherche()"
      (input)="chercher($event)"
      (keydown)="clavier($event)"
      (blur)="touch.emit()"
    />
    <!-- Le message d'erreur de la page, entre le champ et la liste, qui peut être longue. -->
    <ng-content />
    <ul [id]="idListe" role="listbox" aria-label="Quartiers" i18n-aria-label="@@publier.quartiers">
      @for (q of visibles(); track q.slug) {
        <li
          role="option"
          [id]="idListe + '-' + q.slug"
          [attr.aria-selected]="q.slug === value()"
          [class.actif]="q.slug === actif()"
          (mousedown)="$event.preventDefault()"
          (click)="prendre(q)"
        >
          {{ q.nom }}
        </li>
      }
    </ul>
    <!-- « Vérifiez l'orthographe » seulement quand la liste est là : venue de rien, c'est la connexion qu'il faut revoir. -->
    @if (panne()) {
      <div class="panne" role="alert">
        <p i18n="@@publier.quartiersPanne">La liste des quartiers n'a pas pu se charger.</p>
        <button type="button" (click)="recharger()" i18n="@@recherche.reessayer">Réessayer</button>
      </div>
    } @else if (tous().length > 0 && visibles().length === 0) {
      <p class="aucun" i18n="@@publier.aucunQuartier">Aucun quartier ne correspond. Vérifiez l'orthographe.</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    input {
      box-sizing: border-box;
      display: block;
      width: 100%;
      padding: 10px 12px;
      border: 1.5px solid var(--line);
      border-radius: 12px 12px 0 0;
      background: #fff;
      color: var(--ink);
      font: inherit;
      font-size: 16px;
      font-weight: 600;
    }
    input:focus {
      border-color: var(--green);
      box-shadow: 0 0 0 3px rgba(23, 114, 69, 0.15);
      outline: none;
    }
    input[aria-invalid='true'] {
      border-color: var(--red);
    }
    /* Avec un message d'erreur entre les deux, le champ et la liste se détachent. */
    input[aria-invalid='true'] {
      border-radius: 12px;
    }
    input[aria-invalid='true'] ~ ul {
      margin-top: 8px;
      border-top: 1.5px solid var(--line);
      border-radius: 12px;
    }
    ul {
      max-height: 216px;
      margin: 0;
      padding: 4px;
      overflow-y: auto;
      list-style: none;
      border: 1.5px solid var(--line);
      border-top: 0;
      border-radius: 0 0 12px 12px;
      background: #fff;
    }
    li {
      display: flex;
      align-items: center;
      min-height: 40px;
      padding: 0 10px;
      border-radius: 9px;
      font-size: 15px;
      cursor: pointer;
    }
    li:hover,
    li.actif {
      background: var(--bg);
    }
    li[aria-selected='true'] {
      background: var(--green-soft);
      color: var(--green-deep);
      font-weight: 700;
    }
    .aucun {
      margin: 8px 0 0;
      color: var(--slate);
      font-size: 13px;
    }
    .panne {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      margin: 8px 0 0;
      color: var(--ink);
      font-size: 14px;
    }
    .panne p {
      margin: 0;
    }
    .panne button {
      min-height: 40px;
      padding: 0 14px;
      border: 1.5px solid var(--ink);
      border-radius: 12px;
      background: #fff;
      color: var(--ink);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
  `,
})
export class ChoixQuartier implements FormValueControl<string | null> {
  readonly value = model<string | null>(null);
  /** L'id du champ de recherche, pour le <label> de la page. */
  readonly idChamp = input.required<string>();
  readonly decrit = input<string | null>(null);
  readonly touch = output<void>();

  private readonly referentiel = inject(ReferentielService);
  private readonly injector = inject(Injector);
  private readonly champ = viewChild.required<ElementRef<HTMLInputElement>>('champ');
  protected readonly idListe = `bn-quartiers-${++suivant}`;

  protected readonly recherche = signal('');
  /** Le quartier mis en avant par les flèches, que Entrée choisit. */
  protected readonly actif = signal<string | null>(null);

  protected readonly panne = this.referentiel.erreurQuartiers(VILLE_PAR_DEFAUT);

  protected readonly tous = computed<Entree[]>(() =>
    [...this.referentiel.quartiersDe(VILLE_PAR_DEFAUT)()]
      .sort((a, b) => ordreAlphabetique(a.name, b.name))
      .map((q) => ({ slug: q.slug, nom: q.name, cle: sansAccents(q.name) })),
  );
  protected readonly visibles = computed(() => {
    const cle = sansAccents(this.recherche().trim());
    const choisi = this.tous().find((q) => q.slug === this.value());
    // Le nom du quartier déjà choisi n'est pas une recherche : toute la liste reste proposée, pour en changer.
    return cle === '' || choisi?.cle === cle ? this.tous() : this.tous().filter((q) => q.cle.includes(cle));
  });

  constructor() {
    // Un quartier choisi ailleurs (brouillon, modification) : son nom dans le champ, dès que le référentiel le connaît.
    effect(() => {
      const slug = this.value();
      const nom = slug === null ? null : (this.tous().find((q) => q.slug === slug)?.nom ?? null);
      untracked(() => {
        if (nom !== null && sansAccents(this.recherche().trim()) !== sansAccents(nom)) {
          this.recherche.set(nom);
        }
      });
    });
  }

  protected recharger(): void {
    this.referentiel.rechargerQuartiers(VILLE_PAR_DEFAUT);
  }

  focus(options?: FocusOptions): void {
    this.champ().nativeElement.focus(options);
  }

  protected chercher(e: Event): void {
    const texte = (e.target as HTMLInputElement).value;
    this.recherche.set(texte);
    this.actif.set(null);
    // Le nom complet tapé choisit le quartier ; tout autre texte annule le choix.
    const cle = sansAccents(texte.trim());
    this.value.set(this.tous().find((q) => q.cle === cle)?.slug ?? null);
  }

  protected clavier(e: KeyboardEvent): void {
    const liste = this.visibles();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (liste.length === 0) {
        return;
      }
      const i = liste.findIndex((q) => q.slug === this.actif());
      const suivante = e.key === 'ArrowDown' ? (i + 1) % liste.length : (i <= 0 ? liste.length : i) - 1;
      this.actif.set(liste[suivante].slug);
      this.montrer(liste[suivante].slug);
    } else if (e.key === 'Enter') {
      const q = liste.find((x) => x.slug === this.actif()) ?? (liste.length === 1 ? liste[0] : undefined);
      if (q) {
        e.preventDefault();
        this.prendre(q);
      }
    } else if (e.key === 'Escape' && this.actif() !== null) {
      e.preventDefault();
      this.actif.set(null);
    }
  }

  protected prendre(q: Entree): void {
    this.value.set(q.slug);
    this.recherche.set(q.nom);
    this.actif.set(null);
    this.touch.emit();
  }

  /** Garde l'option mise en avant visible dans la liste qui défile. */
  private montrer(slug: string): void {
    afterNextRender(() => document.getElementById(`${this.idListe}-${slug}`)?.scrollIntoView?.({ block: 'nearest' }), {
      injector: this.injector,
    });
  }
}
