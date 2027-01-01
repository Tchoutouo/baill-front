import { ChangeDetectionStrategy, Component, ElementRef, input, model, output, viewChild } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';

/**
 * Un champ texte pour une valeur qui peut être nulle (le nom du quartier tapé : null quand il est pris dans la liste).
 * Un <input> natif lié au formulaire veut une chaîne ; ce contrôle garde aussi `focusBoundControl()` du formulaire.
 */
@Component({
  selector: 'bn-champ-nom',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input
      #champ
      [id]="idChamp()"
      type="text"
      autocomplete="off"
      autocapitalize="words"
      [value]="value() ?? ''"
      [attr.aria-invalid]="enErreur() ? true : null"
      [attr.aria-describedby]="decrit()"
      (input)="taper($event)"
      (blur)="quitter.emit(); touch.emit()"
    />
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    :host {
      display: block;
    }
  `,
})
export class ChampNom implements FormValueControl<string | null> {
  readonly value = model<string | null>(null);
  readonly idChamp = input.required<string>();
  readonly decrit = input<string | null>(null);
  readonly enErreur = input(false);
  readonly touch = output<void>();
  /** Le champ perd le focus, après la dernière saisie. */
  readonly quitter = output<void>();

  private readonly champ = viewChild.required<ElementRef<HTMLInputElement>>('champ');

  focus(options?: FocusOptions): void {
    this.champ().nativeElement.focus(options);
  }

  protected taper(e: Event): void {
    this.value.set((e.target as HTMLInputElement).value);
  }
}
