import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, minLength, required, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../api/auth.api';
import { ErreurApi, erreurDepuis } from '../../api/erreurs';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { Icone } from '../../ui/icone/icone';

const MIN_MOT_DE_PASSE = 8;
/** La limite de bcrypt, comptée en octets comme le back : rien n'est coupé sans le dire. */
const MAX_OCTETS_MOT_DE_PASSE = 72;

interface Alerte {
  code: 'compte_bloque' | 'trop_de_tentatives' | 'trop_de_demandes' | 'reseau';
  /** Secondes à attendre (trop_de_tentatives). */
  n: number | null;
}

function octets(texte: string): number {
  return new TextEncoder().encode(texte).length;
}

/** Un refus qui dit que le lien lui-même ne vaut plus (expiré, déjà servi, email ou jeton illisible). */
function lienRefuse(e: ErreurApi): boolean {
  return e.statut === 422 && (e.code === 'lien_invalide' || (e.champs['identifiant'] ?? []).length > 0 || (e.champs['token'] ?? []).length > 0);
}

function alerteDepuis(e: ErreurApi): Alerte {
  if (e.code === 'compte_bloque') {
    return { code: 'compte_bloque', n: null };
  }
  if (e.statut === 429) {
    return e.retryAfter === null ? { code: 'trop_de_demandes', n: null } : { code: 'trop_de_tentatives', n: Math.ceil(e.retryAfter) };
  }
  return { code: 'reseau', n: null };
}

/**
 * Le lien « Mot de passe oublié » reçu par email : choisir un nouveau mot de passe, puis la session s'ouvre. Marche
 * sans session, dans un autre navigateur que celui de la demande : le jeton et l'email du lien suffisent.
 */
@Component({
  selector: 'bn-nouveau-mot-de-passe',
  imports: [FormField, RouterLink, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="connexion">
      <h1 i18n="@@motDePasse.titre">Choisissez un nouveau mot de passe</h1>
      @if (formulaire()) {
        <p class="pour" i18n="@@motDePasse.pour">Pour {{ email() }}</p>
        <form novalidate (submit)="envoyer($event)">
          <label for="nouveau-mot-de-passe" i18n="@@connexion.nouveauMotDePasse">Nouveau mot de passe</label>
          <div class="secret">
            <input
              id="nouveau-mot-de-passe"
              [type]="voir() ? 'text' : 'password'"
              autocomplete="new-password"
              autocapitalize="none"
              spellcheck="false"
              [formField]="f.password"
              [attr.aria-invalid]="erreur() ? true : null"
              [attr.aria-describedby]="erreur() ? 'nouveau-aide nouveau-erreur' : 'nouveau-aide'"
            />
            <button type="button" class="voir" [attr.aria-pressed]="voir()" (click)="voir.set(!voir())">
              <bn-icone nom="i-eye" /><span class="visuellement-cache" i18n="@@connexion.afficher">Afficher le mot de passe</span>
            </button>
          </div>
          <p class="aide" id="nouveau-aide" i18n="@@connexion.aideMotDePasse">8 caractères au moins.</p>
          @if (erreur(); as m) {
            <p class="erreur" id="nouveau-erreur">{{ m }}</p>
          }
          <button type="submit" class="principal" [attr.aria-disabled]="f().submitting() ? 'true' : null" i18n="@@motDePasse.enregistrer">Enregistrer et me connecter</button>
          @if (alerte(); as a) {
            <div class="alerte" role="alert">
              @switch (a.code) {
                @case ('compte_bloque') {
                  <p i18n="@@connexion.bloque">Ce compte est bloqué. Pour en savoir plus, <a [attr.href]="lienAide" target="_blank" rel="noopener">écrivez à l'aide</a>.</p>
                }
                @case ('trop_de_tentatives') {
                  <p>
                    <span i18n="@@connexion.tropDEssais">Trop d'essais.</span>&ngsp;<span i18n="@@connexion.reessayerDans"
                      >{a.n, plural, =1 {Réessayez dans 1 seconde.} other {Réessayez dans {{ a.n }} secondes.}}</span
                    >
                  </p>
                }
                @case ('trop_de_demandes') {
                  <p i18n="@@codeSms.tropDeDemandes">Trop d'essais. Réessayez dans une minute.</p>
                }
                @default {
                  <p i18n="@@connexion.reseau">Connexion impossible pour le moment. Vérifiez votre réseau et réessayez.</p>
                }
              }
            </div>
          }
        </form>
      } @else {
        <div #lienMort class="alerte" role="alert" tabindex="-1">
          <p i18n="@@motDePasse.lienInvalide">Ce lien a expiré ou n'est plus valable.</p>
          <a class="lien" routerLink="/connexion" [queryParams]="{ mode: 'oubli' }" i18n="@@motDePasse.nouveauLien">Demander un nouveau lien</a>
        </div>
      }
    </section>
  `,
  // Le champ, l'œil, l'aide, les erreurs, le bouton et les alertes : ceux du formulaire de connexion.
  styleUrls: ['../../ui/connexion/formulaire-connexion.css'],
  styles: `
    :host {
      display: block;
      padding: 24px 16px 40px;
    }
    .connexion {
      max-width: 420px;
      margin: 0 auto;
    }
    h1 {
      margin: 0 0 8px;
      font-family: var(--f-display);
      font-size: 28px;
      font-weight: 800;
      line-height: 1.1;
    }
    .pour {
      margin: 0 0 20px;
      color: var(--slate);
      font-size: 15px;
      overflow-wrap: anywhere;
    }
    .alerte:focus {
      outline: none;
    }
    @media (min-width: 900px) {
      :host {
        padding: 56px 40px 72px;
      }
      .connexion {
        padding: 28px 28px 32px;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: #fff;
      }
    }
  `,
})
export class NouveauMotDePasse {
  /** Le jeton du lien (paramètre « token » de l'adresse). */
  readonly token = input<string>();
  /** L'email du compte (paramètre « email » de l'adresse). */
  readonly email = input<string>();

  private readonly auth = inject(AuthApi);
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly aide = inject(AIDE_WHATSAPP);
  private readonly lienMort = viewChild<ElementRef<HTMLElement>>('lienMort');

  protected readonly lienAide = (() => {
    const chiffres = this.aide.replace(/\D/g, '');
    return chiffres ? `https://wa.me/${chiffres}` : null;
  })();

  protected readonly voir = signal(false);
  protected readonly alerte = signal<Alerte | null>(null);
  /** Le serveur a dit que le lien ne vaut plus : le formulaire laisse la place au message. */
  private readonly lienPerime = signal(false);
  protected readonly formulaire = computed(() => !!this.token() && !!this.email() && !this.lienPerime());
  /** Un refus du serveur sur le mot de passe, jusqu'à ce que le mot de passe change. */
  private readonly refus = signal<{ message: string; valeur: string } | null>(null);

  private readonly modele = signal({ password: '' });
  protected readonly f = form(this.modele, (p) => {
    required(p.password, { message: $localize`:@@connexion.motDePasseAChoisir:Choisissez un mot de passe.` });
    minLength(p.password, MIN_MOT_DE_PASSE, { message: $localize`:@@connexion.motDePasseCourt:Au moins 8 caractères.` });
    validate(p.password, ({ value }) =>
      octets(value()) > MAX_OCTETS_MOT_DE_PASSE
        ? { kind: 'maxLength', message: $localize`:@@connexion.motDePasseLong:Mot de passe trop long\u00a0: 72 caractères au plus.` }
        : null,
    );
    validate(p.password, ({ value }) => {
      const r = this.refus();
      return r !== null && r.valeur === value() ? { kind: 'serveur', message: r.message } : null;
    });
  });
  protected readonly erreur = computed(() => {
    const etat = this.f.password();
    return etat.touched() && etat.invalid() ? (etat.errors()[0]?.message ?? null) : null;
  });

  constructor() {
    // Le jeton reste hors des balises de la page.
    inject(Seo).definir({ titre: $localize`:@@connexion.nouveauMotDePasse:Nouveau mot de passe`, chemin: '/mot-de-passe/nouveau', indexer: false });
  }

  protected async envoyer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.f().submitting()) {
      return;
    }
    this.alerte.set(null);
    const accepte = await submit(this.f, () => this.action());
    if (!accepte || this.f().invalid()) {
      this.f.password().focusBoundControl();
    }
  }

  private async action(): Promise<null> {
    const password = this.modele().password;
    try {
      const { user } = await firstValueFrom(this.auth.nouveauMotDePasse({ identifiant: this.email() ?? '', token: this.token() ?? '', password }));
      this.session.connecte(user);
      this.messages.afficher($localize`:@@connexion.motDePasseChange:Mot de passe changé.`);
      void this.router.navigateByUrl('/compte', { replaceUrl: true });
    } catch (e) {
      this.echec(erreurDepuis(e), password);
    }
    return null;
  }

  private echec(e: ErreurApi, password: string): void {
    if (lienRefuse(e)) {
      this.lienPerime.set(true);
      // Le formulaire disparaît : le focus va au message, qui dit quoi faire.
      afterNextRender(() => this.lienMort()?.nativeElement.focus(), { injector: this.injector });
      return;
    }
    const message = e.statut === 422 ? e.champs['password']?.[0] : undefined;
    if (message) {
      this.refus.set({ message, valeur: password });
      return;
    }
    this.alerte.set(alerteDepuis(e));
  }
}
