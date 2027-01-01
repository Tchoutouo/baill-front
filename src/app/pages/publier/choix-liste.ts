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
import { ordreAlphabetique, sansAccents } from '../../regles/quartiers';

/** Une entrée de la liste : la valeur choisie et le nom montré. */
export interface EntreeListe {
  slug: string;
  nom: string;
}

interface Entree extends EntreeListe {
  cle: string;
}

/** L'id de l'option « autre », qu'aucun slug ne peut prendre. */
const AUTRE = '~autre';

let suivant = 0;

/**
 * Une valeur prise dans une liste (la ville, le quartier) : un champ de recherche (sans tenir compte des accents)
 * au-dessus de la liste, que l'on parcourt aux flèches et où Entrée choisit. Taper le nom complet le choisit aussi.
 * Avec `libelleAutre`, une dernière option, toujours là, émet `autre` (« Mon quartier n'est pas dans la liste »).
 */
@Component({
  selector: 'bn-choix-liste',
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
      [attr.placeholder]="placeholder() || null"
      [value]="recherche()"
      (input)="chercher($event)"
      (keydown)="clavier($event)"
      (blur)="touch.emit()"
    />
    <!-- Le message d'erreur de la page, entre le champ et la liste, qui peut être longue. -->
    <ng-content />
    <ul [id]="idListe" role="listbox" [attr.aria-label]="libelleListe()">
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
      @if (libelleAutre(); as libelle) {
        <li
          role="option"
          class="autre"
          [id]="idListe + '-' + idAutre"
          aria-selected="false"
          [class.actif]="actif() === idAutre"
          (mousedown)="$event.preventDefault()"
          (click)="choisirAutre()"
        >
          {{ libelle }}
        </li>
      }
    </ul>
    <!-- Seulement quand la liste est là : venue de rien, c'est la connexion qu'il faut revoir (dit par la page). -->
    @if (tous().length > 0 && visibles().length === 0 && messageAucun()) {
      <p class="aucun">{{ messageAucun() }}</p>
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
    li.autre {
      color: var(--green-deep);
      font-weight: 700;
    }
    .aucun {
      margin: 8px 0 0;
      color: var(--slate);
      font-size: 13px;
    }
  `,
})
export class ChoixListe implements FormValueControl<string | null> {
  readonly value = model<string | null>(null);
  readonly entrees = input.required<readonly EntreeListe[]>();
  /** L'id du champ de recherche, pour le <label> de la page. */
  readonly idChamp = input.required<string>();
  /** Le nom de la liste pour les lecteurs d'écran (« Quartiers »). */
  readonly libelleListe = input.required<string>();
  readonly placeholder = input('');
  /** Dit quand la recherche ne trouve rien, si la liste n'est pas vide. */
  readonly messageAucun = input('');
  readonly libelleAutre = input<string | null>(null);
  readonly decrit = input<string | null>(null);
  readonly touch = output<void>();
  readonly autre = output<void>();

  private readonly injector = inject(Injector);
  private readonly champ = viewChild.required<ElementRef<HTMLInputElement>>('champ');
  protected readonly idListe = `bn-liste-${++suivant}`;
  protected readonly idAutre = AUTRE;

  protected readonly recherche = signal('');
  /** L'entrée mise en avant par les flèches, que Entrée choisit. */
  protected readonly actif = signal<string | null>(null);

  protected readonly tous = computed<Entree[]>(() =>
    [...this.entrees()].sort((a, b) => ordreAlphabetique(a.nom, b.nom)).map((e) => ({ slug: e.slug, nom: e.nom, cle: sansAccents(e.nom) })),
  );
  protected readonly visibles = computed(() => {
    const cle = sansAccents(this.recherche().trim());
    const choisi = this.tous().find((q) => q.slug === this.value());
    // Le nom déjà choisi n'est pas une recherche : toute la liste reste proposée, pour en changer.
    return cle === '' || choisi?.cle === cle ? this.tous() : this.tous().filter((q) => q.cle.includes(cle));
  });

  constructor() {
    // Une valeur choisie ailleurs (brouillon, modification, lecture) : son nom dans le champ, dès que la liste le connaît.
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

  focus(options?: FocusOptions): void {
    this.champ().nativeElement.focus(options);
  }

  protected chercher(e: Event): void {
    const texte = (e.target as HTMLInputElement).value;
    this.recherche.set(texte);
    this.actif.set(null);
    // Le nom complet tapé choisit l'entrée ; tout autre texte annule le choix.
    const cle = sansAccents(texte.trim());
    this.value.set(this.tous().find((q) => q.cle === cle)?.slug ?? null);
  }

  protected clavier(e: KeyboardEvent): void {
    const liste = this.visibles();
    // Les flèches passent aussi par l'option « autre », la dernière.
    const ids = [...liste.map((q) => q.slug), ...(this.libelleAutre() ? [AUTRE] : [])];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (ids.length === 0) {
        return;
      }
      const i = ids.indexOf(this.actif() ?? '');
      const suivante = e.key === 'ArrowDown' ? (i + 1) % ids.length : (i <= 0 ? ids.length : i) - 1;
      this.actif.set(ids[suivante]);
      this.montrer(ids[suivante]);
    } else if (e.key === 'Enter') {
      if (this.actif() === AUTRE) {
        e.preventDefault();
        this.choisirAutre();
        return;
      }
      // Une seule entrée trouvée : Entrée la prend, sans passer par les flèches.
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

  protected choisirAutre(): void {
    this.actif.set(null);
    this.autre.emit();
  }

  /** Garde l'option mise en avant visible dans la liste qui défile. */
  private montrer(slug: string): void {
    afterNextRender(() => document.getElementById(`${this.idListe}-${slug}`)?.scrollIntoView?.({ block: 'nearest' }), {
      injector: this.injector,
    });
  }
}
