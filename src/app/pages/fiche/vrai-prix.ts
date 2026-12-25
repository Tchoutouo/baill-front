import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, LOCALE_ID, output } from '@angular/core';
import { Fiche, Periode } from '../../api/modeles';
import { calculerSejour, NUITS_MAX } from '../../regles/calcul';
import { joursEntre, jourYaounde } from '../../regles/dates';
import { prix } from '../../regles/prix';
import { PrixPipe } from '../../ui/prix.pipe';

export interface DatesSejour {
  arrivee: string;
  depart: string;
}

/**
 * « Le vrai prix » : au mois, le loyer puis tout ce qu'il faut verser à l'entrée ; à la nuit, le prix et, avec des dates,
 * le total du séjour. Les dates ne réservent rien : le propriétaire (ou l'agent) confirme si elles sont libres.
 */
@Component({
  selector: 'bn-vrai-prix',
  imports: [PrixPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vrai-prix.html',
  styleUrl: './vrai-prix.css',
})
export class VraiPrix {
  readonly fiche = input.required<Fiche>();
  readonly periode = input.required<Periode>();
  readonly dates = input<DatesSejour | null>(null);
  /** Des dates valables, ou null quand les deux champs sont vidés. */
  readonly datesChangees = output<DatesSejour | null>();

  private readonly locale = inject(LOCALE_ID);

  /** Le jour de Yaoundé : on n'arrive pas avant. */
  protected readonly aujourdhui = jourYaounde(new Date());
  protected readonly arrivee = linkedSignal(() => this.dates()?.arrivee ?? '');
  protected readonly depart = linkedSignal(() => this.dates()?.depart ?? '');
  protected readonly messageDuree = $localize`:@@filtres.erreurDuree:${NUITS_MAX}:max: nuits au plus.`;

  /** « ordre » : le départ ne suit pas l'arrivée ; « duree » : plus de 90 nuits. */
  protected readonly erreur = computed<'ordre' | 'duree' | null>(() => {
    const a = this.arrivee();
    const d = this.depart();
    const nuits = a && d ? joursEntre(a, d) : NaN;
    if (Number.isNaN(nuits)) {
      return null;
    }
    return nuits < 1 ? 'ordre' : nuits > NUITS_MAX ? 'duree' : null;
  });

  protected readonly sejour = computed(() => {
    const f = this.fiche();
    const a = this.arrivee();
    const d = this.depart();
    return f.price_night !== null && a && d ? calculerSejour(f.price_night, f.price_week, f.stay_deposit, a, d) : null;
  });

  protected montant(valeur: number): string {
    return prix(valeur, this.locale);
  }

  protected changer(champ: 'arrivee' | 'depart', e: Event): void {
    (champ === 'arrivee' ? this.arrivee : this.depart).set((e.target as HTMLInputElement).value);
    const a = this.arrivee();
    const d = this.depart();
    if (this.sejour() !== null) {
      this.datesChangees.emit({ arrivee: a, depart: d });
    } else if (!a && !d) {
      this.datesChangees.emit(null);
    }
  }
}
