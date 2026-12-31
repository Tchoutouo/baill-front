import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, output, signal } from '@angular/core';
import { Subscription, timeout } from 'rxjs';
import { erreurDepuis } from '../../api/erreurs';
import { PublicationApi } from '../../api/publication.api';
import { Icone } from '../../ui/icone/icone';
import { MICRO, PriseDeSon } from './micro';

/** Deux minutes au plus, comme le serveur. */
const DUREE_MAX = 120;
const AVERTISSEMENT = 90;
/** Le serveur attend 20 secondes la transcription ; l'envoi de la note sur un réseau lent s'y ajoute. */
const DELAI_TRANSCRIPTION = 60_000;

type Etat = 'repos' | 'ouverture' | 'enregistrement' | 'envoi';

const deux = (n: number) => String(n).padStart(2, '0');
const enMinutes = (s: number) => `${Math.floor(s / 60)}:${deux(s % 60)}`;

/**
 * « Décrire à voix haute » : la note s'enregistre sur le téléphone (deux minutes au plus), le serveur la transcrit et
 * le texte sort par `texte`. Sans micro dans ce navigateur, rien ne s'affiche ; le champ texte reste toujours là.
 */
@Component({
  selector: 'bn-enregistreur-voix',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'echap()' },
  template: `
    @if (visible()) {
      <div class="voix">
        <button
          type="button"
          class="micro"
          [class.actif]="etat() === 'enregistrement'"
          [attr.aria-disabled]="etat() === 'ouverture' || etat() === 'envoi' ? 'true' : null"
          (click)="basculer()"
        >
          <bn-icone nom="i-mic" />
          @if (etat() === 'enregistrement') {
            <span i18n="@@voix.arreter">Arrêter l'enregistrement</span>
          } @else {
            <span i18n="@@voix.decrire">Décrire à voix haute</span>
          }
        </button>
        @if (etat() === 'enregistrement') {
          <span class="compteur" role="timer">{{ compteur() }}</span>
        }
        @if (etat() === 'envoi') {
          <!-- Pour les yeux : la zone vivante ci-dessous le dit déjà aux lecteurs d'écran. -->
          <span class="ecrit" aria-hidden="true" i18n="@@voix.envoi">On écrit ce que vous avez dit…</span>
        }
      </div>
      <p class="visuellement-cache" aria-live="polite">{{ annonce() }}</p>
    }
    @if (erreur(); as m) {
      <p class="erreur" role="alert">{{ m }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      margin-top: 14px;
    }
    .voix {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .micro {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-height: 52px;
      padding: 0 20px 0 16px;
      border: 1.5px solid var(--green);
      border-radius: var(--r-pilule);
      background: #fff;
      color: var(--green-deep);
      font: inherit;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .micro bn-icone {
      width: 22px;
      height: 22px;
    }
    .micro.actif {
      border-color: var(--red);
      background: var(--red);
      color: #fff;
    }
    /* aria-disabled et non disabled : le bouton touché garde le focus pendant l'ouverture du micro et l'envoi. */
    .micro[aria-disabled='true'] {
      opacity: 0.6;
      cursor: progress;
    }
    .ecrit {
      color: var(--slate);
      font-size: 14px;
      font-weight: 600;
    }
    .compteur {
      color: var(--ink);
      font-size: 15px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .erreur {
      margin: 8px 0 0;
      color: var(--red);
      font-size: 14px;
      font-weight: 600;
    }
    @media (prefers-reduced-motion: no-preference) {
      .micro.actif bn-icone {
        animation: battement 1.2s ease-in-out infinite;
      }
    }
    @keyframes battement {
      50% {
        opacity: 0.45;
      }
    }
  `,
})
export class EnregistreurVoix {
  readonly texte = output<string>();
  /** Vrai de l'arrêt de l'enregistrement jusqu'au retour du texte (ou de l'erreur) : la page attend avant de lire. */
  readonly occupe = output<boolean>();
  /** La note vocale n'est plus possible ici (voix_indisponible, format refusé) : le bouton est parti. */
  readonly perdue = output<void>();

  private readonly micro = inject(MICRO);
  private readonly api = inject(PublicationApi);

  /** Faux sans micro, ou quand le serveur n'a plus de transcription (voix_indisponible). */
  protected readonly visible = signal(this.micro !== null);
  protected readonly etat = signal<Etat>('repos');
  private readonly secondes = signal(0);
  protected readonly compteur = computed(() => `${enMinutes(this.secondes())} / ${enMinutes(DUREE_MAX)}`);
  protected readonly annonce = signal('');
  protected readonly erreur = signal<string | null>(null);

  private prise: PriseDeSon | null = null;
  private debut = 0;
  private minuterie: ReturnType<typeof setInterval> | undefined;
  private envoi: Subscription | null = null;
  private detruit = false;
  /** « Plus que 30 secondes. » est déjà dit pour cet enregistrement. */
  private averti = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.detruit = true;
      clearInterval(this.minuterie);
      this.prise?.annuler();
      this.prise = null;
      this.envoi?.unsubscribe();
    });
  }

  protected basculer(): void {
    if (this.etat() === 'repos') {
      void this.demarrer();
    } else if (this.etat() === 'enregistrement') {
      void this.arreter();
    }
  }

  protected echap(): void {
    if (this.etat() === 'enregistrement') {
      void this.arreter();
    }
  }

  private async demarrer(): Promise<void> {
    if (this.micro === null) {
      return;
    }
    this.erreur.set(null);
    this.etat.set('ouverture');
    let prise: PriseDeSon;
    try {
      prise = await this.micro.ouvrir();
    } catch (e) {
      this.etat.set('repos');
      const refuse = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      this.erreur.set(
        refuse
          ? $localize`:@@voix.refuse:Le micro n'est pas autorisé. Autorisez-le dans votre navigateur, ou écrivez votre description.`
          : $localize`:@@voix.panneMicro:Le micro n'a pas pu démarrer. Écrivez votre description.`,
      );
      return;
    }
    if (this.detruit) {
      prise.annuler();
      return;
    }
    this.prise = prise;
    this.debut = Date.now();
    this.averti = false;
    this.secondes.set(0);
    this.etat.set('enregistrement');
    this.annonce.set($localize`:@@voix.enCours:Enregistrement en cours. Appuyez de nouveau pour arrêter.`);
    this.minuterie = setInterval(() => this.compter(), 1000);
  }

  private compter(): void {
    const s = Math.min(DUREE_MAX, Math.floor((Date.now() - this.debut) / 1000));
    this.secondes.set(s);
    if (s >= DUREE_MAX) {
      void this.arreter();
    } else if (s >= AVERTISSEMENT && !this.averti) {
      this.averti = true;
      this.annonce.set($localize`:@@voix.trenteSecondes:Plus que 30 secondes.`);
    }
  }

  private async arreter(): Promise<void> {
    const prise = this.prise;
    if (prise === null) {
      return;
    }
    clearInterval(this.minuterie);
    this.prise = null;
    // Les secondes écoulées, arrondies au-dessus, entre 1 et 120 : le serveur compte ses minutes avec.
    const duree = Math.min(DUREE_MAX, Math.max(1, Math.ceil((Date.now() - this.debut) / 1000)));
    this.etat.set('envoi');
    this.occupe.emit(true);
    this.annonce.set($localize`:@@voix.envoi:On écrit ce que vous avez dit…`);
    const note = await prise.arreter();
    if (this.detruit) {
      return;
    }
    this.envoi = this.api.transcrire(note, duree).pipe(timeout({ first: DELAI_TRANSCRIPTION })).subscribe({
      next: (texte) => {
        if (texte.trim() !== '') {
          this.texte.emit(texte.trim());
        }
      },
      error: (e) => this.echec(e),
      complete: () => this.finir(),
    });
  }

  private finir(): void {
    if (this.etat() === 'envoi') {
      this.occupe.emit(false);
    }
    this.etat.set('repos');
    this.annonce.set('');
    this.envoi = null;
  }

  private echec(e: unknown): void {
    this.finir();
    const erreur = erreurDepuis(e);
    if (erreur.code === 'voix_indisponible') {
      this.visible.set(false);
      this.perdue.emit();
      this.erreur.set($localize`:@@voix.indisponible:La note vocale n'est pas disponible pour le moment. Écrivez votre description.`);
    } else if (erreur.code === 'format_note') {
      // Ce navigateur enregistre toujours dans ce format : réessayer n'y changerait rien.
      this.visible.set(false);
      this.perdue.emit();
      this.erreur.set($localize`:@@voix.format:Ce navigateur enregistre dans un format que nous ne lisons pas. Écrivez votre description.`);
    } else if (erreur.code === 'note_vide') {
      this.erreur.set($localize`:@@voix.vide:Nous n'avons rien entendu. Réessayez plus près du micro.`);
    } else {
      this.erreur.set($localize`:@@voix.echec:La note n'a pas pu être transcrite. Réessayez ou écrivez votre description.`);
    }
  }
}
