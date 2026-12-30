import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { Publieur, TypeLogement } from '../../api/modeles';
import { Location, ModeleAnnonce } from '../../regles/annonce-form';
import { nomType } from '../../regles/etiquettes';
import { Choix, messageDe, Option } from './choix';
import { AVerifier } from './a-verifier';
import { ChoixQuartier } from './choix-quartier';
import { SuiviLecture } from './suivi-lecture';

/** Étape 1 : qui publie, meublé ou non (et alors comment il se loue), le type, le quartier et un repère. */
@Component({
  selector: 'bn-etape-logement',
  imports: [FormField, Choix, ChoixQuartier, AVerifier],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = champs();
    <h2 class="ph2" tabindex="-1" i18n="@@publier.etape1">Le logement</h2>

    <fieldset>
      <legend><span i18n="@@publier.vousEtes">Vous êtes</span>@if (suivi?.source('publisher'); as s) {<bn-a-verifier [source]="s" />}</legend>
      <bn-choix [formField]="c.publisher" [options]="publieurs" [decrit]="message(c.publisher) ? 'pub-erreur-publisher' : null" />
      @if (message(c.publisher); as m) {
        <p class="erreur" id="pub-erreur-publisher">{{ m }}</p>
      }
    </fieldset>

    <fieldset>
      <legend><span i18n="@@publier.meuble">Le logement est-il meublé&nbsp;?</span>@if (suivi?.source('furnished'); as s) {<bn-a-verifier [source]="s" />}</legend>
      <bn-choix [formField]="c.furnished" [options]="meuble" [decrit]="message(c.furnished) ? 'pub-erreur-furnished' : null" />
      @if (message(c.furnished); as m) {
        <p class="erreur" id="pub-erreur-furnished">{{ m }}</p>
      }
    </fieldset>

    @if (!c.location().hidden()) {
      <fieldset>
        <legend><span i18n="@@publier.location">Vous le louez</span>@if (suivi?.source('location'); as s) {<bn-a-verifier [source]="s" />}</legend>
        <bn-choix [formField]="c.location" [options]="locations" [decrit]="message(c.location) ? 'pub-erreur-location' : null" />
        @if (message(c.location); as m) {
          <p class="erreur" id="pub-erreur-location">{{ m }}</p>
        }
      </fieldset>
    }

    <fieldset>
      <legend><span i18n="@@publier.type">Type de logement</span>@if (suivi?.source('type'); as s) {<bn-a-verifier [source]="s" />}</legend>
      <bn-choix [formField]="c.type" [options]="types" [decrit]="message(c.type) ? 'pub-erreur-type' : null" />
      @if (message(c.type); as m) {
        <p class="erreur" id="pub-erreur-type">{{ m }}</p>
      }
    </fieldset>

    <label for="pub-quartier"><span i18n="@@publier.quartier">Quartier</span>@if (suivi?.source('quartier'); as s) {<bn-a-verifier [source]="s" />}</label>
    <bn-choix-quartier idChamp="pub-quartier" [formField]="c.quartier" [decrit]="message(c.quartier) ? 'pub-erreur-quartier' : null">
      @if (message(c.quartier); as m) {
        <p class="erreur" id="pub-erreur-quartier">{{ m }}</p>
      }
    </bn-choix-quartier>

    <label for="pub-repere"><span i18n="@@publier.repere">Repère (facultatif)</span>@if (suivi?.source('landmark'); as s) {<bn-a-verifier [source]="s" />}</label>
    <input
      id="pub-repere"
      type="text"
      placeholder="Ex.&nbsp;: à 5 minutes à pied de Polytechnique"
      i18n-placeholder="@@publier.repereExemple"
      [formField]="c.landmark"
      [attr.aria-invalid]="message(c.landmark) ? true : null"
      [attr.aria-describedby]="message(c.landmark) ? 'pub-erreur-landmark' : null"
    />
    @if (message(c.landmark); as m) {
      <p class="erreur" id="pub-erreur-landmark">{{ m }}</p>
    }
  `,
  styleUrls: ['./formulaire.css'],
})
export class EtapeLogement {
  readonly champs = input.required<FieldTree<ModeleAnnonce>>();
  protected readonly message = messageDe;
  /** Absent hors de la page Publier (modification d'une annonce) : pas de marques. */
  protected readonly suivi = inject(SuiviLecture, { optional: true });

  protected readonly publieurs: readonly Option<Publieur>[] = [
    { valeur: 'proprietaire', libelle: $localize`:@@publier.proprietaire:Le propriétaire` },
    { valeur: 'agent', libelle: $localize`:@@publier.agent:Un agent` },
  ];
  protected readonly meuble: readonly Option<boolean>[] = [
    { valeur: true, libelle: $localize`:@@publier.meubleOui:Oui, meublé` },
    { valeur: false, libelle: $localize`:@@publier.meubleNon:Non` },
  ];
  protected readonly locations: readonly Option<Location>[] = [
    { valeur: 'nuit', libelle: $localize`:@@publier.aLaNuit:À la nuit` },
    { valeur: 'mois', libelle: $localize`:@@publier.auMois:Au mois` },
    { valeur: 'les_deux', libelle: $localize`:@@publier.lesDeux:Les deux` },
  ];
  protected readonly types: readonly Option<TypeLogement>[] = (['chambre', 'studio', 'appartement', 'maison'] as const).map((t) => ({
    valeur: t,
    libelle: nomType(t),
  }));
}
