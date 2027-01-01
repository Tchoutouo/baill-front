import { ChangeDetectionStrategy, Component, computed, effect, inject, input, LOCALE_ID, untracked } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { ReferentielService } from '../../api/referentiel.service';
import { DESCRIPTION_MAX, ModeleAnnonce, nomQuartierDuModele, titrePropose } from '../../regles/annonce-form';
import { estAnglais } from '../../regles/langue';
import { AVerifier } from './a-verifier';
import { messageDe } from './choix';
import { SuiviLecture } from './suivi-lecture';

/**
 * Le titre proposé (type, meublé, quartier) remplit le titre tant que la personne n'y a pas touché : à chaque nouvelle
 * proposition, un titre vide ou égal à la précédente est remplacé. À appeler dans le constructeur de la page.
 */
export function suivreTitre(champs: FieldTree<ModeleAnnonce>): void {
  const referentiel = inject(ReferentielService);
  const proposition = computed(() => {
    const lieu = { ville: champs.ville().value(), quartier: champs.quartier().value(), quartier_propose: champs.quartier_propose().value() };
    return titrePropose(champs.type().value(), champs.furnished().value(), nomQuartierDuModele(lieu, (v, s) => referentiel.nomQuartier(v, s)));
  });
  let precedente: string | null = null;
  effect(() => {
    // Rien à proposer tant que le type ou le nom du quartier manque (le référentiel peut arriver après le brouillon).
    const nouvelle = proposition();
    if (nouvelle === '') {
      return;
    }
    untracked(() => {
      const titre = champs.title().value();
      if (titre.trim() === '' || titre === precedente) {
        champs.title().value.set(nouvelle);
      }
      precedente = nouvelle;
    });
  });
}

/** Étape 4 : les équipements à cocher, le titre (déjà proposé) et la description. */
@Component({
  selector: 'bn-etape-details',
  imports: [FormField, AVerifier],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = champs();
    <h2 class="ph2" tabindex="-1" i18n="@@publier.etape4">Les détails</h2>

    <fieldset>
      <legend i18n="@@publier.equipements">Équipements</legend>
      @if (referentiel.equipements().length > 0) {
        <div class="puces">
          @for (e of referentiel.equipements(); track e.code) {
            <label class="puce">
              <input type="checkbox" [checked]="coche(e.code)" (change)="basculer(e.code)" />
              <span>{{ anglais ? e.label_en : e.label_fr }}</span>
              @if (coche(e.code) && suivi?.sourceEquipement(e.code); as s) {
                <bn-a-verifier [source]="s" />
              }
            </label>
          }
        </div>
      } @else if (referentiel.erreurEquipements()) {
        <p class="aide" i18n="@@publier.equipementsIndisponibles">La liste des équipements n'a pas pu être chargée. Vous pourrez les ajouter plus tard en modifiant l'annonce.</p>
      }
    </fieldset>

    <label for="pub-titre"><span i18n="@@publier.titre">Titre</span>@if (suivi?.source('title'); as s) {<bn-a-verifier [source]="s" />}</label>
    <input
      id="pub-titre"
      type="text"
      autocapitalize="sentences"
      [formField]="c.title"
      [attr.aria-invalid]="message(c.title) ? true : null"
      [attr.aria-describedby]="message(c.title) ? 'pub-erreur-titre' : null"
    />
    @if (message(c.title); as m) {
      <p class="erreur" id="pub-erreur-titre">{{ m }}</p>
    }

    <label for="pub-description"><span i18n="@@publier.description">Description</span>@if (suivi?.source('description'); as s) {<bn-a-verifier [source]="s" />}</label>
    <textarea
      id="pub-description"
      rows="6"
      autocapitalize="sentences"
      placeholder="Décrivez le logement&nbsp;: pièces, état, eau, électricité, accès…"
      i18n-placeholder="@@publier.descriptionExemple"
      [formField]="c.description"
      [attr.aria-invalid]="message(c.description) ? true : null"
      [attr.aria-describedby]="message(c.description) ? 'pub-compteur pub-erreur-description' : 'pub-compteur'"
    ></textarea>
    <p class="aide compteur" id="pub-compteur">{{ c.description().value().length }} / {{ max }}</p>
    @if (message(c.description); as m) {
      <p class="erreur" id="pub-erreur-description">{{ m }}</p>
    }
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    textarea {
      resize: vertical;
      line-height: 1.45;
      font-weight: 500;
    }
    .compteur {
      text-align: right;
    }
  `,
})
export class EtapeDetails {
  readonly champs = input.required<FieldTree<ModeleAnnonce>>();
  protected readonly message = messageDe;
  protected readonly referentiel = inject(ReferentielService);
  protected readonly anglais = estAnglais(inject(LOCALE_ID));
  protected readonly max = DESCRIPTION_MAX;
  /** Absent hors de la page Publier (modification d'une annonce) : pas de marques. */
  protected readonly suivi = inject(SuiviLecture, { optional: true });

  constructor() {
    this.referentiel.chargerEquipements();
  }

  protected coche(code: string): boolean {
    return this.champs().equipments().value().includes(code);
  }

  protected basculer(code: string): void {
    const champ = this.champs().equipments();
    champ.value.update((liste) => (liste.includes(code) ? liste.filter((c) => c !== code) : [...liste, code]));
    champ.markAsTouched();
  }
}
