import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  Signal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthApi } from '../../api/auth.api';
import { ErreurApi, erreurDepuis } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { NumerosApi } from '../../api/numeros.api';
import { SessionService } from '../../commun/session.service';
import { masquerTelephone } from '../../regles/telephone';

type Etape = 'envoi' | 'code';
type CodeErreur =
  | 'code_invalide'
  | 'code_expire'
  | 'trop_d_essais'
  | 'trop_tot'
  | 'trop_de_codes'
  | 'trop_de_demandes'
  | 'session_expiree'
  | 'reseau';
interface Erreur {
  code: CodeErreur;
  /** Essais restants (code_invalide) ou secondes à attendre (trop_tot). */
  n: number | null;
}

const LONGUEUR = 6;
/** Les refus qui jugent le code lui-même : il faut en taper un autre. */
const CODE_JUGE = new Set<CodeErreur>(['code_invalide', 'code_expire', 'trop_d_essais']);
/** Les échecs où le même code peut repartir tel quel. */
const A_RETENTER = new Set<CodeErreur>(['reseau', 'trop_de_demandes']);

function nombre(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

function erreurAffichee(e: ErreurApi): Erreur {
  if (e.statut === 401) {
    return { code: 'session_expiree', n: null };
  }
  switch (e.code) {
    case 'code_invalide':
      return { code: e.code, n: nombre(e.donnees['attempts_left']) };
    case 'trop_tot':
      return e.retryAfter === null ? { code: 'trop_de_demandes', n: null } : { code: e.code, n: Math.ceil(e.retryAfter) };
    case 'code_expire':
    case 'trop_d_essais':
    case 'trop_de_codes':
    case 'trop_de_demandes':
      return { code: e.code, n: null };
    default:
      return { code: 'reseau', n: null };
  }
}

/**
 * Confirmer par SMS que le numéro WhatsApp d'une annonce est bien à la personne connectée, une fois par compte : elle
 * demande le code, puis le tape. Émet `confirme` avec le compte à jour, la session déjà mise à jour.
 */
@Component({
  selector: 'bn-code-sms',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './code-sms.html',
  styleUrl: './code-sms.css',
})
export class CodeSms {
  /** Le numéro à confirmer, au format +237… */
  readonly telephone = input.required<string>();
  readonly confirme = output<User>();

  private readonly numeros = inject(NumerosApi);
  private readonly auth = inject(AuthApi);
  private readonly session = inject(SessionService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly champCode = viewChild<ElementRef<HTMLInputElement>>('champCode');

  protected readonly cases = Array.from({ length: LONGUEUR }, (_, i) => i);
  protected readonly etape = signal<Etape>('envoi');
  protected readonly code = signal('');
  protected readonly erreur = signal<Erreur | null>(null);
  protected readonly enCours = signal(false);

  protected readonly masque = computed(() => masquerTelephone(this.telephone()));
  private readonly validite = signal(600);
  protected readonly minutes = computed(() => Math.max(1, Math.round(this.validite() / 60)));
  protected readonly codeRefuse = computed(() => {
    const e = this.erreur();
    return e !== null && CODE_JUGE.has(e.code);
  });

  private readonly finRenvoi = signal(0);
  private readonly maintenant = signal(0);
  private minuteur: ReturnType<typeof setInterval> | null = null;
  /** Secondes avant de pouvoir redemander un code. */
  protected readonly attente = computed(() => Math.max(0, Math.ceil((this.finRenvoi() - this.maintenant()) / 1000)));
  protected readonly attenteLisible = computed(() => {
    const a = this.attente();
    return `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.arreterCompte());
  }

  protected retentable(e: Erreur): boolean {
    return A_RETENTER.has(e.code);
  }

  /** « Recevoir le code », puis « Renvoyer le code » : le SMS ne part qu'à la demande. */
  protected demander(): void {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    this.erreur.set(null);
    this.numeros
      .demanderCode(this.telephone())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reponse) => {
          this.enCours.set(false);
          this.validite.set(nombre(reponse.expires_in) ?? 600);
          this.viderCode();
          this.etape.set('code');
          this.demarrerCompte(nombre(reponse.resend_in) ?? 60);
          this.focaliser(this.champCode);
        },
        error: (e: unknown) => {
          const erreur = erreurDepuis(e);
          if (erreur.statut === 409 && erreur.code === 'deja_confirme') {
            // Confirmé entre-temps (un autre onglet, une autre annonce) : le compte relu suffit.
            this.relireCompte();
            return;
          }
          this.enCours.set(false);
          this.afficher(erreur);
        },
      });
  }

  /** Seuls les chiffres comptent (un code collé avec des espaces passe) ; le 6e lance la vérification. */
  protected taper(evenement: Event): void {
    const champ = evenement.target as HTMLInputElement;
    const chiffres = champ.value.replace(/\D/g, '').slice(0, LONGUEUR);
    if (champ.value !== chiffres) {
      champ.value = chiffres;
    }
    this.code.set(chiffres);
    if (chiffres.length === LONGUEUR) {
      this.verifierCode();
    }
  }

  protected soumettreCode(evenement: Event): void {
    evenement.preventDefault();
    this.verifierCode();
  }

  protected verifierCode(): void {
    if (this.enCours() || this.code().length !== LONGUEUR) {
      return;
    }
    this.enCours.set(true);
    this.erreur.set(null);
    this.numeros
      .confirmer(this.telephone(), this.code())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ user }) => this.fini(user),
        error: (e: unknown) => {
          this.enCours.set(false);
          const affichee = this.afficher(erreurDepuis(e));
          if (CODE_JUGE.has(affichee.code)) {
            this.viderCode();
            this.focaliser(this.champCode);
          }
        },
      });
  }

  private relireCompte(): void {
    this.auth
      .moi()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => this.fini(user),
        error: (e: unknown) => {
          this.enCours.set(false);
          this.afficher(erreurDepuis(e));
        },
      });
  }

  /** Le numéro est confirmé : la session prend le compte à jour avant que la page reprenne. */
  private fini(user: User): void {
    this.enCours.set(false);
    this.arreterCompte();
    this.session.connecte(user);
    this.confirme.emit(user);
  }

  /** Le message du refus ; une session expirée est oubliée ici, la page la redemandera au prochain envoi. */
  private afficher(e: ErreurApi): Erreur {
    const affichee = erreurAffichee(e);
    if (affichee.code === 'session_expiree') {
      this.session.expiree();
    }
    this.erreur.set(affichee);
    return affichee;
  }

  /** Le champ aussi : sans changement visible pour Angular (un refus immédiat), il garderait les chiffres tapés. */
  private viderCode(): void {
    this.code.set('');
    const champ = this.champCode()?.nativeElement;
    if (champ) {
      champ.value = '';
    }
  }

  /** Le compte à rebours suit l'horloge : un onglet en arrière-plan, ralenti par le navigateur, reste juste. */
  private demarrerCompte(secondes: number): void {
    this.arreterCompte();
    const maintenant = Date.now();
    this.maintenant.set(maintenant);
    this.finRenvoi.set(maintenant + secondes * 1000);
    this.minuteur = setInterval(() => {
      this.maintenant.set(Date.now());
      if (this.attente() === 0) {
        this.arreterCompte();
      }
    }, 1000);
  }

  private arreterCompte(): void {
    if (this.minuteur !== null) {
      clearInterval(this.minuteur);
      this.minuteur = null;
    }
  }

  /** Le champ reçoit le focus tout de suite s'il est affiché, sinon dès que la nouvelle étape l'est. */
  private focaliser(champ: Signal<ElementRef<HTMLInputElement> | undefined>): void {
    const present = champ();
    if (present) {
      present.nativeElement.focus();
      return;
    }
    afterNextRender(() => champ()?.nativeElement.focus(), { injector: this.injector });
  }
}
