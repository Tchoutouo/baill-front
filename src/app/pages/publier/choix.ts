import { ChangeDetectionStrategy, Component, ElementRef, input, model, output, viewChildren } from '@angular/core';
import { FieldTree, FormValueControl } from '@angular/forms/signals';

export interface Option<T> {
  valeur: T;
  libelle: string;
}

/** Le message sous un champ : une fois le champ quitté, ou après un essai d'envoi (submit les marque tous). */
export function messageDe(champ: FieldTree<unknown>): string | null {
  const etat = champ();
  if (etat.hidden() || !etat.touched() || !etat.invalid()) {
    return null;
  }
  return etat.errors()[0]?.message ?? null;
}

let suivant = 0;

/**
 * Une réponse parmi quelques-unes, en pastilles : des boutons radio, que l'on parcourt aux flèches. Sert aussi pour
 * « meublé : oui ou non », que les radios natives de Signal Forms ne savent pas lier à un booléen.
 */
@Component({
  selector: 'bn-choix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (o of options(); track o.valeur) {
      <label class="puce">
        <input
          #radio
          type="radio"
          [name]="nom"
          [checked]="o.valeur === value()"
          [attr.aria-invalid]="decrit() ? true : null"
          [attr.aria-describedby]="decrit()"
          (change)="value.set(o.valeur)"
          (blur)="touch.emit()"
        />
        <span>{{ o.libelle }}</span>
      </label>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .puce {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 14px;
      border: 1.5px solid var(--line);
      border-radius: var(--r-pilule);
      background: #fff;
      font-size: 14.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .puce:has(input:checked) {
      border-color: var(--green);
      background: var(--green-soft);
      color: var(--green-deep);
    }
    .puce:has(input[aria-invalid='true']) {
      border-color: var(--red);
    }
    .puce:has(input:focus-visible) {
      outline: 2px solid var(--green);
      outline-offset: 2px;
    }
    input {
      width: 18px;
      height: 18px;
      margin: 0;
      accent-color: var(--green);
    }
    input:focus-visible {
      outline: none;
    }
  `,
})
export class Choix<T> implements FormValueControl<T | null> {
  readonly value = model<T | null>(null);
  readonly options = input.required<readonly Option<T>[]>();
  /** L'id du message d'erreur affiché, à relier à chaque réponse. */
  readonly decrit = input<string | null>(null);
  readonly touch = output<void>();

  protected readonly nom = `bn-choix-${++suivant}`;
  private readonly radios = viewChildren<ElementRef<HTMLInputElement>>('radio');

  /** Le focus va à la réponse cochée, sinon à la première. */
  focus(options?: FocusOptions): void {
    const liste = this.radios().map((r) => r.nativeElement);
    (liste.find((r) => r.checked) ?? liste[0])?.focus(options);
  }
}
