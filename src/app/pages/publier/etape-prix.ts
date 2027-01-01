import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { aLaNuit, auMois, AVANCE_MAX, avecCommission, CAUTION_MAX, ModeleAnnonce } from '../../regles/annonce-form';
import { calculerEntree } from '../../regles/calcul';
import { Icone } from '../../ui/icone/icone';
import { PrixPipe } from '../../ui/prix.pipe';
import { AVerifier } from './a-verifier';
import { messageDe } from './choix';
import { SuiviLecture } from './suivi-lecture';

/**
 * Étape 3 : le prix. Au mois, le loyer, l'avance et la caution en mois, et la commission d'un agent ; à la nuit, le prix
 * par nuit, celui de la semaine et une caution éventuelle. Ce que verront les visiteurs se calcule pendant la saisie.
 */
@Component({
  selector: 'bn-etape-prix',
  imports: [FormField, Icone, PrixPipe, AVerifier],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = champs();
    <h2 class="ph2" tabindex="-1" i18n="@@publier.etape3">Le prix</h2>

    @if (mois()) {
      @if (nuit()) {
        <h3 class="sous-titre" i18n="@@publier.auMois">Au mois</h3>
      }
      <label for="pub-loyer"><span i18n="@@publier.loyer">Loyer par mois (FCFA)</span>@if (suivi?.source('price_month'); as s) {<bn-a-verifier [source]="s" />}</label>
      <input
        id="pub-loyer"
        type="number"
        inputmode="numeric"
        [formField]="c.price_month"
        [attr.aria-invalid]="message(c.price_month) ? true : null"
        [attr.aria-describedby]="message(c.price_month) ? 'pub-erreur-loyer' : null"
      />
      @if (message(c.price_month); as m) {
        <p class="erreur" id="pub-erreur-loyer">{{ m }}</p>
      }

      @for (s of steppers; track s.id) {
        @let champ = s.id === 'pub-avance' ? c.advance_months : c.deposit_months;
        <div class="stp" [class.invalide]="message(champ)">
          <div class="stp-texte">
            <label [for]="s.id">{{ s.libelle }}@if (suivi?.source(s.id === 'pub-avance' ? 'advance_months' : 'deposit_months'); as m) {<bn-a-verifier [source]="m" />}</label>
            @if (montant(champ().value()); as m) {
              <small>{{ m | bnPrix }}</small>
            }
          </div>
          <div class="ctr">
            <button type="button" [attr.aria-label]="s.moins" (click)="pas(champ, -1, s.max)"><bn-icone nom="i-minus" /></button>
            <input
              [id]="s.id"
              type="number"
              inputmode="numeric"
              [formField]="champ"
              [attr.aria-invalid]="message(champ) ? true : null"
              [attr.aria-describedby]="message(champ) ? s.id + '-erreur' : null"
            />
            <button type="button" [attr.aria-label]="s.plus" (click)="pas(champ, 1, s.max)"><bn-icone nom="i-plus" /></button>
          </div>
        </div>
        @if (message(champ); as m) {
          <p class="erreur" [id]="s.id + '-erreur'">{{ m }}</p>
        }
      }

      @if (commission()) {
        <label for="pub-commission"><span i18n="@@publier.commission">Votre commission (FCFA)</span>@if (suivi?.source('agent_commission'); as s) {<bn-a-verifier [source]="s" />}</label>
        <input
          id="pub-commission"
          type="number"
          inputmode="numeric"
          [formField]="c.agent_commission"
          [attr.aria-invalid]="message(c.agent_commission) ? true : null"
          [attr.aria-describedby]="message(c.agent_commission) ? 'pub-erreur-commission pub-aide-commission' : 'pub-aide-commission'"
        />
        <p class="aide" id="pub-aide-commission" i18n="@@publier.commissionAide">Affichée aux visiteurs. Pas de frais de visite.</p>
        @if (message(c.agent_commission); as m) {
          <p class="erreur" id="pub-erreur-commission">{{ m }}</p>
        }
      }

      @if (entree(); as e) {
        <p class="live" i18n="@@publier.visiteursMois">Les visiteurs verront&nbsp;: <b>{{ e.loyer | bnPrix }}</b> par mois, et <b>{{ e.total | bnPrix }}</b> à verser à l'entrée.</p>
      }
    }

    @if (nuit()) {
      @if (mois()) {
        <h3 class="sous-titre" i18n="@@publier.aLaNuit">À la nuit</h3>
      }
      <label for="pub-nuit"><span i18n="@@publier.prixNuit">Prix par nuit (FCFA)</span>@if (suivi?.source('price_night'); as s) {<bn-a-verifier [source]="s" />}</label>
      <input
        id="pub-nuit"
        type="number"
        inputmode="numeric"
        [formField]="c.price_night"
        [attr.aria-invalid]="message(c.price_night) ? true : null"
        [attr.aria-describedby]="message(c.price_night) ? 'pub-erreur-nuit' : null"
      />
      @if (message(c.price_night); as m) {
        <p class="erreur" id="pub-erreur-nuit">{{ m }}</p>
      }

      <label for="pub-semaine"><span i18n="@@publier.prixSemaine">Prix à la semaine (facultatif)</span>@if (suivi?.source('price_week'); as s) {<bn-a-verifier [source]="s" />}</label>
      <input
        id="pub-semaine"
        type="number"
        inputmode="numeric"
        [formField]="c.price_week"
        [attr.aria-invalid]="message(c.price_week) ? true : null"
        [attr.aria-describedby]="message(c.price_week) ? 'pub-aide-semaine pub-erreur-semaine' : 'pub-aide-semaine'"
      />
      <p class="aide" id="pub-aide-semaine" i18n="@@publier.semaineAide">Pour 7 nuits.</p>
      @if (message(c.price_week); as m) {
        <p class="erreur" id="pub-erreur-semaine">{{ m }}</p>
      }

      <label for="pub-caution-sejour"><span i18n="@@publier.cautionSejour">Caution du séjour (facultatif)</span>@if (suivi?.source('stay_deposit'); as s) {<bn-a-verifier [source]="s" />}</label>
      <input
        id="pub-caution-sejour"
        type="number"
        inputmode="numeric"
        [formField]="c.stay_deposit"
        [attr.aria-invalid]="message(c.stay_deposit) ? true : null"
        [attr.aria-describedby]="message(c.stay_deposit) ? 'pub-erreur-caution-sejour' : null"
      />
      @if (message(c.stay_deposit); as m) {
        <p class="erreur" id="pub-erreur-caution-sejour">{{ m }}</p>
      }

      @if (prixNuit(); as n) {
        <p class="live" i18n="@@publier.visiteursNuit">Les visiteurs verront&nbsp;: <b>{{ n | bnPrix }}</b> par nuit.</p>
      }
    }
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    .sous-titre {
      margin: 20px 0 0;
      font-size: 16px;
      font-weight: 800;
    }
    .stp {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 12px;
      padding: 6px 8px 6px 12px;
      border: 1.5px solid var(--line);
      border-radius: 12px;
      background: #fff;
    }
    .stp.invalide {
      border-color: var(--red);
    }
    .stp label {
      margin: 0;
    }
    .stp small {
      display: block;
      margin-top: 2px;
      color: var(--slate);
      font-size: 12px;
    }
    .ctr {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .ctr button {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border: 1.5px solid var(--line);
      border-radius: 50%;
      background: #fff;
      color: var(--ink);
      cursor: pointer;
    }
    .ctr button bn-icone {
      width: 16px;
      height: 16px;
    }
    .ctr input {
      width: 3.6em;
      padding: 6px 4px;
      text-align: center;
      -moz-appearance: textfield;
    }
    .ctr input::-webkit-inner-spin-button,
    .ctr input::-webkit-outer-spin-button {
      margin: 0;
      -webkit-appearance: none;
    }
    .live {
      margin: 16px 0 0;
      padding: 11px 14px;
      border: 2px solid var(--green);
      border-radius: 16px;
      background: #fff;
      font-size: 14.5px;
      line-height: 1.45;
    }
    .live b {
      color: var(--green-deep);
      font-family: var(--f-display);
      font-size: 17px;
      white-space: nowrap;
    }
  `,
})
export class EtapePrix {
  readonly champs = input.required<FieldTree<ModeleAnnonce>>();
  protected readonly message = messageDe;

  private readonly modele = computed(() => this.champs()().value());
  protected readonly mois = computed(() => auMois(this.modele()));
  protected readonly nuit = computed(() => aLaNuit(this.modele()));
  protected readonly commission = computed(() => avecCommission(this.modele()));

  /** Absent hors de la page Publier (modification d'une annonce) : pas de marques. */
  protected readonly suivi = inject(SuiviLecture, { optional: true });
  protected readonly steppers = [
    stepper('pub-avance', $localize`:@@publier.avance:Avance (en mois)`, AVANCE_MAX),
    stepper('pub-caution', $localize`:@@publier.caution:Caution (en mois)`, CAUTION_MAX),
  ];

  /** Le loyer et le total à l'entrée, dès qu'un loyer valable est tapé ; avance et caution vides comptent pour 0. */
  protected readonly entree = computed(() => {
    const c = this.champs();
    const loyer = c.price_month().value();
    if (loyer === null || !c.price_month().valid()) {
      return null;
    }
    const nombre = (v: number | null) => (v !== null && Number.isFinite(v) && v > 0 ? v : 0);
    const m = this.modele();
    const commission = this.commission() ? nombre(m.agent_commission) : null;
    return { loyer, total: calculerEntree(loyer, nombre(m.advance_months), nombre(m.deposit_months), commission).total };
  });

  protected readonly prixNuit = computed(() => {
    const c = this.champs().price_night;
    return c().value() !== null && c().valid() ? c().value() : null;
  });

  /** Ce que représentent les mois d'avance ou de caution, au loyer tapé. */
  protected montant(mois: number | null): number | null {
    const loyer = this.entree()?.loyer ?? null;
    return loyer !== null && mois !== null && Number.isInteger(mois) && mois > 0 ? loyer * mois : null;
  }

  protected pas(champ: FieldTree<number | null>, delta: number, max: number): void {
    const actuel = champ().value();
    const depart = actuel !== null && Number.isFinite(actuel) ? Math.round(actuel) : 0;
    champ().value.set(Math.min(max, Math.max(0, depart + delta)));
    champ().markAsTouched();
  }
}

function stepper(id: string, libelle: string, max: number) {
  return {
    id,
    libelle,
    max,
    moins: $localize`:@@publier.moinsUnMois:${libelle}:champ:\u00a0: un mois de moins`,
    plus: $localize`:@@publier.plusUnMois:${libelle}:champ:\u00a0: un mois de plus`,
  };
}
