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
  output,
  signal,
  viewChild,
} from '@angular/core';
import { EnregistreurVoix } from './enregistreur-voix';
import { EtapePhotos } from './etape-photos';
import { FilePhotos } from './file-photos';
import { MICRO } from './micro';
import { SuiviLecture } from './suivi-lecture';

/** Comme le serveur : au-delà, la lecture refuse le message. */
const TEXTE_MAX = 1000;

/**
 * Étape 0 de la page Publier : des photos, une note vocale ou quelques mots, et l'aide remplit l'annonce. Rien n'y est
 * obligatoire : « Remplir moi-même » mène au formulaire comme avant.
 */
@Component({
  selector: 'bn-etape-aide',
  imports: [EtapePhotos, EnregistreurVoix],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="ph2" tabindex="-1" i18n="@@aide.titre">Publiez en 2 minutes</h2>
    <p class="plead" i18n="@@aide.chapeau">Ajoutez vos photos et dites en quelques mots ce que vous louez. Nous remplissons l'annonce, vous vérifiez.</p>

    <bn-etape-photos [photos]="photos()" [titre]="false" />

    @if (voix()) {
      <bn-enregistreur-voix (texte)="ajouter($event)" (occupe)="transcription.set($event)" (perdue)="voixPossible.set(false)" />
    }

    <label for="aide-texte" class="libelle">
      @if (voix() && voixPossible()) {
        <span i18n="@@aide.ouEcrivez">ou écrivez</span>
      } @else {
        <span i18n="@@aide.decrivez">Décrivez votre logement</span>
      }
    </label>
    <textarea
      id="aide-texte"
      rows="4"
      autocapitalize="sentences"
      [attr.maxlength]="max"
      aria-describedby="aide-exemple"
      [value]="suivi.texte()"
      (input)="suivi.texte.set(valeur($event))"
      [disabled]="enCours()"
    ></textarea>
    <p class="aide" id="aide-exemple" i18n="@@aide.exemple">Exemple&nbsp;: Studio meublé à Bastos, 25&nbsp;000 la nuit, climatisé, avec gardien.</p>

    <p class="ia" i18n="@@aide.ia">Vos photos et votre message sont lus par un service d'IA pour remplir l'annonce. L'enregistrement de votre voix est effacé dès qu'il est transcrit.</p>

    <!-- Toujours là, vide hors lecture : un lecteur d'écran annonce ce qui s'y écrit. -->
    <p class="lecture" role="status">@if (enCours()) {<span i18n="@@aide.lecture">On lit vos photos et votre message…</span>}</p>
    @if (enCours()) {
      <button #boutonAnnuler type="button" class="btn-full secondaire" (click)="annuler.emit()" i18n="@@aide.annuler">Annuler</button>
    } @else {
      <button #boutonRemplir type="button" class="btn-full" [disabled]="!peutRemplir()" (click)="remplir.emit()" i18n="@@aide.remplir">Remplir mon annonce</button>
    }
    <button type="button" class="moi-meme" [disabled]="enCours()" (click)="aLaMain.emit()" i18n="@@aide.moiMeme">Remplir moi-même</button>
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    textarea {
      resize: vertical;
      line-height: 1.45;
      font-weight: 500;
    }
    .libelle {
      margin-top: 18px;
    }
    .ia {
      margin: 16px 0 0;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--green-soft);
      color: var(--green-deep);
      font-size: 13px;
      line-height: 1.45;
    }
    .lecture:empty {
      margin: 0;
    }
    .lecture {
      margin: 16px 0 0;
      color: var(--ink);
      font-weight: 700;
    }
    .btn-full {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 52px;
      margin-top: 16px;
      padding: 12px;
      border: 0;
      border-radius: 14px;
      background: var(--green);
      color: #fff;
      font: inherit;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-full:disabled {
      background: #a9bdb0;
      cursor: not-allowed;
    }
    .btn-full.secondaire {
      border: 1.5px solid var(--ink);
      background: #fff;
      color: var(--ink);
    }
    .moi-meme {
      display: block;
      margin: 14px auto 0;
      padding: 8px;
      border: 0;
      background: none;
      color: var(--green-deep);
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }
    .moi-meme:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `,
})
export class EtapeAide {
  readonly photos = input.required<FilePhotos>();
  /** La note vocale est disponible côté serveur ; le bouton n'apparaît en plus que si le navigateur a un micro. */
  readonly voix = input(false);
  /** La lecture est partie : on attend la réponse. */
  readonly enCours = input(false);
  readonly remplir = output<void>();
  readonly annuler = output<void>();
  readonly aLaMain = output<void>();

  protected readonly suivi = inject(SuiviLecture);
  /** Le bouton de note vocale peut s'afficher : un micro dans ce navigateur, et la voix pas perdue en route. */
  protected readonly voixPossible = signal(inject(MICRO) !== null);
  protected readonly max = TEXTE_MAX;
  /** Une note vocale en cours de transcription : son texte n'est pas encore dans le champ, la lecture l'attend. */
  protected readonly transcription = signal(false);
  protected readonly peutRemplir = computed(
    () => !this.transcription() && (this.photos().tokens().length > 0 || this.suivi.texte().trim() !== ''),
  );

  private readonly boutonAnnuler = viewChild<ElementRef<HTMLButtonElement>>('boutonAnnuler');
  private readonly boutonRemplir = viewChild<ElementRef<HTMLButtonElement>>('boutonRemplir');

  constructor() {
    // Le bouton touché disparaît (« Remplir mon annonce » devient « Annuler », et l'inverse) : le focus suit,
    // au lieu de tomber sur la page.
    const injector = inject(Injector);
    let depart = true;
    effect(() => {
      const enCours = this.enCours();
      if (depart) {
        depart = false;
        return;
      }
      afterNextRender(() => (enCours ? this.boutonAnnuler() : this.boutonRemplir())?.nativeElement.focus(), { injector });
    });
  }

  protected valeur(e: Event): string {
    return (e.target as HTMLTextAreaElement).value;
  }

  /** Le texte de la note vocale s'ajoute à ce qui est déjà écrit. */
  protected ajouter(texte: string): void {
    const actuel = this.suivi.texte();
    this.suivi.texte.set((actuel.trim() === '' ? texte : `${actuel.trimEnd()} ${texte}`).slice(0, TEXTE_MAX));
  }
}
