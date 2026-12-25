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
  linkedSignal,
  LOCALE_ID,
  output,
  Signal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthApi, CorpsVerification } from '../../api/auth.api';
import { ErreurApi, erreurDepuis } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { estAnglais } from '../../regles/langue';
import { masquerTelephone, normaliserTelephone, telephoneLisible, validerTelephone } from '../../regles/telephone';

type Etape = 'numero' | 'code' | 'noms';
type CodeErreur =
  | 'code_invalide'
  | 'code_expire'
  | 'trop_d_essais'
  | 'trop_tot'
  | 'trop_de_codes'
  | 'trop_de_demandes'
  | 'compte_bloque'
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

const numeroInvalide = () => $localize`:@@telephone.invalide:Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.`;

function nombre(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

function erreurAffichee(e: ErreurApi): Erreur {
  switch (e.code) {
    case 'code_invalide':
      return { code: e.code, n: nombre(e.donnees['attempts_left']) };
    case 'trop_tot':
      return e.retryAfter === null ? { code: 'trop_de_demandes', n: null } : { code: e.code, n: Math.ceil(e.retryAfter) };
    case 'code_expire':
    case 'trop_d_essais':
    case 'trop_de_codes':
    case 'trop_de_demandes':
    case 'compte_bloque':
      return { code: e.code, n: null };
    default:
      return { code: 'reseau', n: null };
  }
}

/** « 6 99 12 34 56 » pour un numéro camerounais : le champ affiche déjà +237. */
function pourSaisie(telephone: string | null): string {
  if (!telephone) {
    return '';
  }
  const e164 = normaliserTelephone(telephone);
  return e164 ? telephoneLisible(e164).replace(/^\+237 /, '') : telephone;
}

/**
 * La connexion par code SMS, en trois temps : le numéro, le code reçu, puis les noms pour un premier compte.
 * Émet `connecte` une fois la session ouverte.
 */
@Component({
  selector: 'bn-code-sms',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './code-sms.html',
  styleUrl: './code-sms.css',
})
export class CodeSms {
  /** Le numéro déjà connu (celui de l'annonce, du compte), pour pré-remplir le champ. */
  readonly telephone = input<string | null>(null);
  readonly connecte = output<User>();

  private readonly auth = inject(AuthApi);
  private readonly session = inject(SessionService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly langue = estAnglais(inject(LOCALE_ID)) ? 'en' : 'fr';
  private readonly aide = inject(AIDE_WHATSAPP);

  private readonly champNumero = viewChild<ElementRef<HTMLInputElement>>('champNumero');
  private readonly champCode = viewChild<ElementRef<HTMLInputElement>>('champCode');
  private readonly champPrenom = viewChild<ElementRef<HTMLInputElement>>('champPrenom');
  private readonly champNom = viewChild<ElementRef<HTMLInputElement>>('champNom');

  protected readonly cases = Array.from({ length: LONGUEUR }, (_, i) => i);
  protected readonly etape = signal<Etape>('numero');
  protected readonly saisie = linkedSignal(() => pourSaisie(this.telephone()));
  protected readonly erreurNumero = signal<string | null>(null);
  protected readonly code = signal('');
  protected readonly prenom = signal('');
  protected readonly nom = signal('');
  private readonly nomsEssayes = signal(false);
  protected readonly prenomManque = computed(() => this.nomsEssayes() && this.prenom().trim() === '');
  protected readonly nomManque = computed(() => this.nomsEssayes() && this.nom().trim() === '');
  protected readonly erreur = signal<Erreur | null>(null);
  protected readonly enCours = signal(false);

  /** Le numéro auquel le code est parti, au format +237… */
  private readonly numero = signal('');
  protected readonly masque = computed(() => masquerTelephone(this.numero()));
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

  protected readonly lienAide = (() => {
    const chiffres = this.aide.replace(/\D/g, '');
    return chiffres ? `https://wa.me/${chiffres}` : null;
  })();

  constructor() {
    this.destroyRef.onDestroy(() => this.arreterCompte());
  }

  protected valeur(evenement: Event): string {
    return (evenement.target as HTMLInputElement).value;
  }

  protected retentable(e: Erreur): boolean {
    return A_RETENTER.has(e.code);
  }

  /** Étape 1 : le numéro est vérifié ici avant tout appel. */
  protected demander(evenement: Event): void {
    evenement.preventDefault();
    if (this.enCours()) {
      return;
    }
    const saisie = this.saisie();
    const message = saisie.trim() === '' ? numeroInvalide() : validerTelephone(saisie, true);
    this.erreurNumero.set(message);
    if (message !== null) {
      this.erreur.set(null);
      this.focaliser(this.champNumero);
      return;
    }
    this.envoyerCode(normaliserTelephone(saisie) as string);
  }

  protected renvoyer(): void {
    if (!this.enCours()) {
      this.envoyerCode(this.numero());
    }
  }

  protected changerDeNumero(): void {
    this.arreterCompte();
    this.erreur.set(null);
    this.viderCode();
    this.etape.set('numero');
    this.focaliser(this.champNumero);
  }

  /** Étape 2 : seuls les chiffres comptent (un code collé avec des espaces passe) ; le 6e lance la vérification. */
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

  /** Étape 3 : le même code repart, avec les noms. */
  protected continuer(evenement: Event): void {
    evenement.preventDefault();
    if (this.enCours()) {
      return;
    }
    this.nomsEssayes.set(true);
    const first_name = this.prenom().trim();
    const last_name = this.nom().trim();
    if (first_name === '') {
      this.focaliser(this.champPrenom);
      return;
    }
    if (last_name === '') {
      this.focaliser(this.champNom);
      return;
    }
    this.verifierCode({ first_name, last_name });
  }

  protected verifierCode(noms?: { first_name: string; last_name: string }): void {
    if (this.enCours() || this.code().length !== LONGUEUR) {
      return;
    }
    this.enCours.set(true);
    this.erreur.set(null);
    const corps: CorpsVerification = { phone: this.numero(), code: this.code(), ...noms, locale: this.langue };
    this.auth
      .verifier(corps)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ user }) => {
          this.enCours.set(false);
          this.arreterCompte();
          this.session.connecte(user);
          this.connecte.emit(user);
        },
        error: (e: unknown) => {
          this.enCours.set(false);
          const erreur = erreurDepuis(e);
          if (erreur.code === 'noms_requis') {
            this.etape.set('noms');
            this.focaliser(this.champPrenom);
            return;
          }
          const affichee = erreurAffichee(erreur);
          this.erreur.set(affichee);
          if (CODE_JUGE.has(affichee.code)) {
            this.viderCode();
            this.etape.set('code');
            this.focaliser(this.champCode);
          }
        },
      });
  }

  private envoyerCode(numero: string): void {
    this.enCours.set(true);
    this.erreur.set(null);
    this.auth
      .demanderCode(numero, this.langue)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reponse) => {
          this.enCours.set(false);
          this.numero.set(numero);
          this.validite.set(nombre(reponse.expires_in) ?? 600);
          this.viderCode();
          this.etape.set('code');
          this.demarrerCompte(nombre(reponse.resend_in) ?? 60);
          this.focaliser(this.champCode);
        },
        error: (e: unknown) => {
          this.enCours.set(false);
          const erreur = erreurDepuis(e);
          if (erreur.statut === 422 && erreur.champs['phone']) {
            this.erreurNumero.set(numeroInvalide());
            this.focaliser(this.champNumero);
            return;
          }
          this.erreur.set(erreurAffichee(erreur));
        },
      });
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
