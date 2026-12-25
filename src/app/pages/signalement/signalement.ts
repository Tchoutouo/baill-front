import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { AnnoncesApi } from '../../api/annonces.api';
import { erreurDepuis } from '../../api/erreurs';
import { Motif } from '../../api/modeles';
import { normaliserTelephone, validerTelephone } from '../../regles/telephone';

const LONGUEUR_MAX = 1000;

/** Signaler une annonce à l'équipe : un motif, et si on veut un commentaire et un numéro pour être rappelé. */
@Component({
  selector: 'bn-signalement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (envoye()) {
      <p class="merci" role="status" i18n="@@signalement.merci">Merci. Notre équipe va regarder cette annonce.</p>
      <button #boutonFermer type="button" class="principal" (click)="fermer.emit()" i18n="@@feuille.fermer">Fermer</button>
    } @else {
      <form novalidate (submit)="envoyer($event)">
        <fieldset [attr.aria-describedby]="erreurMotif() ? 'signalement-erreur-motif' : null">
          <legend i18n="@@signalement.question">Que se passe-t-il&nbsp;?</legend>
          @for (m of motifs; track m.valeur) {
            <label class="motif">
              <input
                #radio
                type="radio"
                name="signalement-motif"
                [value]="m.valeur"
                [checked]="motif() === m.valeur"
                (change)="choisir(m.valeur)"
              />
              {{ m.nom }}
            </label>
          }
          @if (erreurMotif()) {
            <p class="erreur" id="signalement-erreur-motif" i18n="@@signalement.erreurMotif">Choisissez un motif.</p>
          }
        </fieldset>

        <label class="champ" for="signalement-commentaire" i18n="@@signalement.commentaire">Commentaire (facultatif)</label>
        <textarea id="signalement-commentaire" rows="4" [attr.maxlength]="longueurMax" [value]="commentaire()" (input)="commentaire.set(valeur($event))"></textarea>

        <label class="champ" for="signalement-numero" i18n="@@signalement.numero">Votre numéro (facultatif)</label>
        <input
          #numero
          id="signalement-numero"
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          [value]="telephone()"
          [attr.aria-invalid]="erreurTelephone() ? true : null"
          [attr.aria-describedby]="erreurTelephone() ? 'signalement-aide signalement-erreur-numero' : 'signalement-aide'"
          (input)="telephone.set(valeur($event))"
        />
        <p class="aide" id="signalement-aide" i18n="@@signalement.aide">Pour que notre équipe puisse vous rappeler.</p>
        @if (erreurTelephone(); as e) {
          <p class="erreur" id="signalement-erreur-numero">{{ e }}</p>
        }

        <button type="submit" class="principal" [attr.aria-disabled]="enCours()" i18n="@@signalement.envoyer">Envoyer le signalement</button>
        @if (erreurEnvoi(); as e) {
          <p class="erreur" role="alert">{{ e }}</p>
        }
      </form>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 16px 20px 24px;
    }
    fieldset {
      margin: 0 0 16px;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 8px;
      padding: 0;
      font-size: 15px;
      font-weight: 700;
    }
    .motif {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid var(--line);
      border-radius: 12px;
      font-size: 14.5px;
      cursor: pointer;
    }
    .motif + .motif {
      margin-top: 6px;
    }
    .motif:has(input:checked) {
      border-color: var(--green);
      background: var(--green-soft);
    }
    .motif input {
      width: 18px;
      height: 18px;
      margin: 0;
      accent-color: var(--green);
    }
    .champ {
      display: block;
      margin: 14px 0 6px;
      font-size: 14px;
      font-weight: 700;
    }
    textarea,
    input[type='tel'] {
      box-sizing: border-box;
      display: block;
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: 12px;
      color: var(--ink);
      font: inherit;
      font-size: 15px;
    }
    textarea {
      resize: vertical;
    }
    [aria-invalid='true'] {
      border-color: var(--red);
    }
    .aide {
      margin: 6px 0 0;
      color: var(--slate);
      font-size: 13px;
    }
    .erreur {
      margin: 6px 0 0;
      color: var(--red);
      font-size: 13.5px;
      font-weight: 600;
    }
    .principal {
      display: block;
      width: 100%;
      min-height: 48px;
      margin-top: 20px;
      border: 0;
      border-radius: 12px;
      background: var(--green);
      color: #fff;
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .principal[aria-disabled='true'] {
      opacity: 0.6;
      cursor: progress;
    }
    .merci {
      margin: 8px 0 0;
      font-size: 15.5px;
      line-height: 1.45;
    }
  `,
})
export class Signalement {
  readonly reference = input.required<string>();
  readonly fermer = output<void>();

  private readonly api = inject(AnnoncesApi);
  private readonly premierMotif = viewChild<ElementRef<HTMLInputElement>>('radio');
  private readonly champNumero = viewChild<ElementRef<HTMLInputElement>>('numero');
  private readonly boutonFermer = viewChild<ElementRef<HTMLButtonElement>>('boutonFermer');

  protected readonly longueurMax = LONGUEUR_MAX;
  protected readonly motifs: { valeur: Motif; nom: string }[] = [
    { valeur: 'frais_de_visite', nom: $localize`:@@signalement.fraisDeVisite:On m'a demandé de payer la visite` },
    { valeur: 'deja_loue', nom: $localize`:@@signalement.dejaLoue:Le logement est déjà loué` },
    { valeur: 'prix_faux', nom: $localize`:@@signalement.prixFaux:Le prix n'est pas le bon` },
    { valeur: 'photos_fausses', nom: $localize`:@@signalement.photosFausses:Les photos ne correspondent pas` },
    { valeur: 'arnaque', nom: $localize`:@@signalement.arnaque:Arnaque ou faux bailleur` },
    { valeur: 'autre', nom: $localize`:@@signalement.autre:Autre` },
  ];

  protected readonly motif = signal<Motif | null>(null);
  protected readonly commentaire = signal('');
  protected readonly telephone = signal('');
  protected readonly erreurMotif = signal(false);
  protected readonly erreurTelephone = signal<string | null>(null);
  protected readonly erreurEnvoi = signal<string | null>(null);
  protected readonly enCours = signal(false);
  protected readonly envoye = signal(false);

  constructor() {
    // Le formulaire disparaît avec le bouton qui avait le focus : il passe à « Fermer », sous le remerciement.
    effect(() => this.boutonFermer()?.nativeElement.focus());
  }

  protected valeur(e: Event): string {
    return (e.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected choisir(m: Motif): void {
    this.motif.set(m);
    this.erreurMotif.set(false);
  }

  /** Rien ne part sans motif ni avec un numéro refusé ; le premier champ en faute reçoit le focus. */
  protected envoyer(e: Event): void {
    e.preventDefault();
    if (this.enCours()) {
      return;
    }
    const motif = this.motif();
    const erreurTelephone = validerTelephone(this.telephone(), false);
    this.erreurMotif.set(motif === null);
    this.erreurTelephone.set(erreurTelephone);
    if (motif === null) {
      this.premierMotif()?.nativeElement.focus();
      return;
    }
    if (erreurTelephone !== null) {
      this.champNumero()?.nativeElement.focus();
      return;
    }
    const corps: { reason: Motif; comment?: string; phone?: string } = { reason: motif };
    const commentaire = this.commentaire().trim();
    const telephone = normaliserTelephone(this.telephone());
    if (commentaire) {
      corps.comment = commentaire;
    }
    if (telephone) {
      corps.phone = telephone;
    }
    this.enCours.set(true);
    this.erreurEnvoi.set(null);
    this.api.signaler(this.reference(), corps).subscribe({
      next: () => {
        this.enCours.set(false);
        this.envoye.set(true);
      },
      error: (err: unknown) => {
        this.enCours.set(false);
        this.erreurEnvoi.set(
          erreurDepuis(err).statut === 429
            ? $localize`:@@signalement.tropDeDemandes:Vous avez envoyé plusieurs signalements. Réessayez plus tard.`
            : $localize`:@@signalement.echec:Le signalement n'a pas pu être envoyé. Vérifiez votre connexion, puis réessayez.`,
        );
      },
    });
  }
}
