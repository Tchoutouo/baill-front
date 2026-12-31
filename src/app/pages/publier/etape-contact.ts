import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { PhotoCarte } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { SessionService } from '../../commun/session.service';
import { auMois, carteApercu, ModeleAnnonce } from '../../regles/annonce-form';
import { pourSaisie } from '../../regles/telephone';
import { CarteAnnonce } from '../../ui/carte-annonce/carte-annonce';
import { messageDe } from './choix';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';

/**
 * Étape 5 : les numéros (celui du compte par défaut), l'accord pour les donner, et l'annonce telle que les visiteurs la
 * verront dans les résultats. En modification, l'accord a déjà été donné : ni case, ni numéro du compte par défaut.
 */
@Component({
  selector: 'bn-etape-contact',
  imports: [FormField, CarteAnnonce],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = champs();
    @if (edition()) {
      <h2 class="ph2" tabindex="-1" i18n="@@modifier.contact">Contact</h2>
    } @else {
      <h2 class="ph2" tabindex="-1" i18n="@@publier.etape5">Contact et envoi</h2>
    }
    <p class="plead" i18n="@@publier.contactConseil">Les visiteurs vous écrivent directement sur WhatsApp.</p>

    <label for="pub-whatsapp" i18n="@@publier.whatsapp">Numéro WhatsApp</label>
    <div class="tel" [class.invalide]="message(c.whatsapp_phone)">
      <span aria-hidden="true">+237</span>
      <input
        id="pub-whatsapp"
        type="tel"
        inputmode="tel"
        autocomplete="tel-national"
        [formField]="c.whatsapp_phone"
        [attr.aria-invalid]="message(c.whatsapp_phone) ? true : null"
        [attr.aria-describedby]="message(c.whatsapp_phone) ? 'pub-erreur-whatsapp' : null"
      />
    </div>
    @if (message(c.whatsapp_phone); as m) {
      <p class="erreur" id="pub-erreur-whatsapp">{{ m }}</p>
    }

    <label for="pub-appels" i18n="@@publier.appels">Numéro pour les appels (facultatif)</label>
    <div class="tel" [class.invalide]="message(c.call_phone)">
      <span aria-hidden="true">+237</span>
      <input
        id="pub-appels"
        type="tel"
        inputmode="tel"
        autocomplete="tel-national"
        [formField]="c.call_phone"
        [attr.aria-invalid]="message(c.call_phone) ? true : null"
        [attr.aria-describedby]="message(c.call_phone) ? 'pub-erreur-appels' : null"
      />
    </div>
    @if (message(c.call_phone); as m) {
      <p class="erreur" id="pub-erreur-appels">{{ m }}</p>
    }

    @if (!edition()) {
      <label class="case">
        <input
          type="checkbox"
          [formField]="c.consent"
          [attr.aria-invalid]="message(c.consent) ? true : null"
          [attr.aria-describedby]="message(c.consent) ? 'pub-erreur-accord' : null"
        />
        <span i18n="@@publier.accord">J'accepte que ces numéros soient donnés aux personnes qui veulent me contacter pour cette annonce.</span>
      </label>
      @if (message(c.consent); as m) {
        <p class="erreur" id="pub-erreur-accord">{{ m }}</p>
      }
    }

    <h3 class="apercu-titre" i18n="@@publier.apercu">Aperçu</h3>
    <!-- Une image de l'annonce, pas une vraie carte : ni lien ni favori tant qu'elle n'est pas en ligne. -->
    <div class="apercu" inert>
      <bn-carte-annonce [annonce]="carte()" [periode]="periode()" sizes="320px" />
    </div>
    @if (!edition()) {
      <p class="note" i18n="@@publier.relecture">Notre équipe relit chaque annonce avant sa mise en ligne. Vous recevrez un SMS.</p>
    }
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    .tel {
      display: flex;
      align-items: center;
      border: 1.5px solid var(--line);
      border-radius: 12px;
      background: #fff;
    }
    .tel:focus-within {
      border-color: var(--green);
      box-shadow: 0 0 0 3px rgba(23, 114, 69, 0.15);
    }
    .tel.invalide {
      border-color: var(--red);
    }
    .tel span {
      padding: 0 2px 0 12px;
      color: var(--slate);
      font-size: 16px;
      font-weight: 600;
    }
    .tel input {
      border: 0;
      box-shadow: none !important;
    }
    .case {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin: 18px 0 0;
      font-size: 14px;
      line-height: 1.4;
      cursor: pointer;
    }
    .case input {
      flex: none;
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--green);
    }
    .apercu-titre {
      margin: 22px 0 8px;
      font-size: 13.5px;
      font-weight: 700;
    }
    .apercu {
      max-width: 320px;
    }
  `,
})
export class EtapeContact {
  readonly champs = input.required<FieldTree<ModeleAnnonce>>();
  /** La photo de couverture une fois envoyée ; sans elle, la carte montre un appareil photo. */
  readonly couverture = input<PhotoCarte | null>(null);
  /** La page de modification : les numéros sont ceux de l'annonce, l'accord est acquis. */
  readonly edition = input(false);
  protected readonly message = messageDe;

  private readonly referentiel = inject(ReferentielService);
  private readonly modele = computed(() => this.champs()().value());
  protected readonly periode = computed(() => (auMois(this.modele()) ? 'mois' : 'nuit'));
  protected readonly carte = computed(() => {
    const m = this.modele();
    const nom = m.quartier === null ? '' : (this.referentiel.nomQuartier(VILLE_PAR_DEFAUT, m.quartier) ?? '');
    return carteApercu(m, nom, this.couverture());
  });

  constructor() {
    // Le numéro du compte par défaut, dans les champs encore vides que la personne n'a pas touchés.
    const session = inject(SessionService);
    effect(() => {
      const u = session.utilisateur();
      // En modification, un numéro d'appel vide est celui de l'annonce : le remplir serait une modification.
      if (u === null || this.edition()) {
        return;
      }
      untracked(() => {
        const c = this.champs();
        for (const champ of [c.whatsapp_phone, c.call_phone]) {
          if (champ().value().trim() === '' && !champ().touched()) {
            champ().value.set(pourSaisie(u.phone));
          }
        }
      });
    });
  }
}
