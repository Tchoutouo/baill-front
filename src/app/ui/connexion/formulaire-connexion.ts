import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  linkedSignal,
  LOCALE_ID,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FieldTree, form, FormField, hidden, maxLength, minLength, required, submit, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { AuthApi, ReponseOubli } from '../../api/auth.api';
import { ErreurApi, erreurDepuis } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { lireIdentifiant, messageIdentifiant } from '../../regles/identifiant';
import { estAnglais } from '../../regles/langue';
import { Icone } from '../icone/icone';
import { BoutonGoogle } from './bouton-google';
import { GoogleIdentite } from './google';

export type ModeConnexion = 'connexion' | 'inscription' | 'oubli';

interface Saisie {
  first_name: string;
  last_name: string;
  identifiant: string;
  code: string;
  password: string;
}

/** Les champs dans l'ordre de la page : le focus va au premier en faute. */
type NomChamp = keyof Saisie;
const CHAMPS: NomChamp[] = ['first_name', 'last_name', 'identifiant', 'code', 'password'];

const VIDE: Saisie = { first_name: '', last_name: '', identifiant: '', code: '', password: '' };

/** Comme le back : 60 caractères au plus pour le prénom et le nom. */
const MAX_NOM = 60;
const MIN_MOT_DE_PASSE = 8;
/** La limite de bcrypt, comptée en octets comme le back : rien n'est coupé sans le dire. */
const MAX_OCTETS_MOT_DE_PASSE = 72;
const LONGUEUR_CODE = 6;
/** La durée du lien « Mot de passe oublié » envoyé par email (config/auth.php du back). */
const MINUTES_LIEN = 60;

type CodeAlerte =
  | 'identifiants_invalides'
  | 'trop_de_tentatives'
  | 'compte_bloque'
  | 'code_invalide'
  | 'code_expire'
  | 'trop_d_essais'
  | 'trop_tot'
  | 'trop_de_codes'
  | 'trop_de_demandes'
  | 'email_non_confirme'
  | 'compte_google_different'
  | 'google_echec'
  | 'reseau';

interface Alerte {
  code: CodeAlerte;
  /** Essais restants (code_invalide) ou secondes à attendre (trop_tot, trop_de_tentatives). */
  n: number | null;
  /** L'email du compte à confirmer (email_non_confirme). */
  email?: string;
  /** Une alerte de Google s'affiche sous son bouton, les autres sous le bouton du formulaire. */
  google?: boolean;
}

/** Le lien ou le code parti pour « Mot de passe oublié », et pour quel identifiant. */
interface Envoi {
  canal: 'email' | 'sms';
  vers: string;
  minutes: number;
}

function nombre(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

function attente(e: ErreurApi, code: 'trop_tot' | 'trop_de_tentatives'): Alerte {
  return e.retryAfter === null ? { code: 'trop_de_demandes', n: null } : { code, n: Math.ceil(e.retryAfter) };
}

function alerteDepuis(e: ErreurApi): Alerte {
  switch (e.code) {
    case 'identifiants_invalides':
    case 'compte_bloque':
    case 'code_expire':
    case 'trop_d_essais':
    case 'trop_de_codes':
      return { code: e.code, n: null };
    case 'code_invalide':
      return { code: e.code, n: nombre(e.donnees['attempts_left']) };
    case 'trop_tot':
      return attente(e, 'trop_tot');
    case 'email_non_confirme': {
      const email = e.donnees['email'];
      return { code: e.code, n: null, ...(typeof email === 'string' && email !== '' ? { email } : {}) };
    }
    case 'compte_google_different':
      return { code: e.code, n: null };
    case 'google_invalide':
    case 'google_indisponible':
      return { code: 'google_echec', n: null };
    default:
      return e.statut === 429 ? attente(e, 'trop_de_tentatives') : { code: 'reseau', n: null };
  }
}

function octets(texte: string): number {
  return new TextEncoder().encode(texte).length;
}

/**
 * Se connecter, créer un compte ou refaire son mot de passe, avec un email ou un numéro.
 * Ni titre ni carte : la page ou la feuille qui l'accueille les donne. Émet `connecte` une fois la session ouverte.
 */
@Component({
  selector: 'bn-formulaire-connexion',
  imports: [FormField, Icone, BoutonGoogle, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulaire-connexion.html',
  styleUrl: './formulaire-connexion.css',
})
export class FormulaireConnexion {
  readonly mode = model<ModeConnexion>('connexion');
  /** L'email ou le numéro déjà connu, pour pré-remplir le champ. */
  readonly identifiant = input('');
  readonly connecte = output<User>();

  private readonly auth = inject(AuthApi);
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessagesService);
  private readonly injector = inject(Injector);
  private readonly langue = estAnglais(inject(LOCALE_ID)) ? 'en' : 'fr';
  private readonly aide = inject(AIDE_WHATSAPP);
  protected readonly google = inject(GoogleIdentite);

  protected readonly lienAide = (() => {
    const chiffres = this.aide.replace(/\D/g, '');
    return chiffres ? `https://wa.me/${chiffres}` : null;
  })();

  /** La saisie ; l'identifiant donné par la page la remplace, le reste est gardé. */
  private readonly modele = linkedSignal<string, Saisie>({
    source: this.identifiant,
    computation: (identifiant, avant) => ({ ...(avant?.value ?? VIDE), identifiant }),
  });

  protected readonly alerte = signal<Alerte | null>(null);
  /** Les refus du back, champ par champ, tant que le champ garde la valeur refusée. */
  private readonly refus = signal<Partial<Record<NomChamp, { message: string; valeur: string }>>>({});
  private readonly envoi = signal<Envoi | null>(null);
  private readonly renvoiEnCours = signal(false);
  private readonly googleEnCours = signal(false);
  protected readonly voir = signal(false);

  /** L'envoi de « Mot de passe oublié », s'il vaut pour l'identifiant affiché. */
  protected readonly envoiCourant = computed(() => {
    const e = this.envoi();
    return e !== null && e.vers === lireIdentifiant(this.modele().identifiant)?.valeur ? e : null;
  });
  protected readonly etapeCode = computed(() => this.mode() === 'oubli' && this.envoiCourant()?.canal === 'sms');
  protected readonly identifiantPris = computed(() => {
    const r = this.refus().identifiant;
    return r !== undefined && r.valeur === this.modele().identifiant;
  });

  protected readonly f = form(this.modele, (p) => {
    const inscription = () => this.mode() === 'inscription';
    const nouveau = () => this.mode() === 'inscription' || this.etapeCode();
    hidden(p.first_name, { when: () => !inscription() });
    hidden(p.last_name, { when: () => !inscription() });
    hidden(p.code, { when: () => !this.etapeCode() });
    hidden(p.password, { when: () => this.mode() === 'oubli' && !this.etapeCode() });

    const prenom = $localize`:@@profil.prenomRequis:Indiquez votre prénom.`;
    const nom = $localize`:@@profil.nomRequis:Indiquez votre nom.`;
    required(p.first_name, { message: prenom });
    validate(p.first_name, ({ value }) => (value() !== '' && value().trim() === '' ? { kind: 'required', message: prenom } : null));
    maxLength(p.first_name, MAX_NOM);
    validate(p.first_name, ({ value }) => this.refusPour('first_name', value()));
    required(p.last_name, { message: nom });
    validate(p.last_name, ({ value }) => (value() !== '' && value().trim() === '' ? { kind: 'required', message: nom } : null));
    maxLength(p.last_name, MAX_NOM);
    validate(p.last_name, ({ value }) => this.refusPour('last_name', value()));

    validate(p.identifiant, ({ value }) => {
      const message = messageIdentifiant(value());
      return message === null ? null : { kind: 'identifiant', message };
    });
    validate(p.identifiant, ({ value }) => this.refusPour('identifiant', value()));

    required(p.code, { message: $localize`:@@connexion.codeRequis:Indiquez le code reçu par SMS.` });
    validate(p.code, ({ value }) =>
      value() !== '' && value().replace(/\D/g, '').length !== LONGUEUR_CODE
        ? { kind: 'code', message: $localize`:@@connexion.codeLongueur:Le code a 6 chiffres.` }
        : null,
    );
    validate(p.code, ({ value }) => this.refusPour('code', value()));

    required(p.password, {
      message: () =>
        nouveau()
          ? $localize`:@@connexion.motDePasseAChoisir:Choisissez un mot de passe.`
          : $localize`:@@connexion.motDePasseRequis:Indiquez votre mot de passe.`,
    });
    minLength(p.password, MIN_MOT_DE_PASSE, { message: $localize`:@@connexion.motDePasseCourt:Au moins 8 caractères.`, when: nouveau });
    validate(p.password, ({ value }) =>
      nouveau() && octets(value()) > MAX_OCTETS_MOT_DE_PASSE
        ? { kind: 'maxLength', message: $localize`:@@connexion.motDePasseLong:Mot de passe trop long\u00a0: 72 caractères au plus.` }
        : null,
    );
    validate(p.password, ({ value }) => this.refusPour('password', value()));
  });

  private readonly champs: Record<NomChamp, FieldTree<string>> = {
    first_name: this.f.first_name,
    last_name: this.f.last_name,
    identifiant: this.f.identifiant,
    code: this.f.code,
    password: this.f.password,
  };

  protected readonly occupe = computed(() => this.f().submitting() || this.renvoiEnCours() || this.googleEnCours());

  constructor() {
    // Changer de mode, ici ou depuis la page, garde l'identifiant et oublie le reste : mot de passe, code, messages.
    let avant: ModeConnexion | null = null;
    effect(() => {
      const mode = this.mode();
      if (avant !== null && mode !== avant) {
        untracked(() => this.repartir());
      }
      avant = mode;
    });
  }

  /** Le message sous le champ, une fois le champ quitté ou le formulaire envoyé. */
  protected message(champ: FieldTree<string>): string | null {
    const etat = champ();
    if (!etat.touched() || !etat.invalid()) {
      return null;
    }
    return etat.errors()[0]?.message ?? null;
  }

  /** L'aide (à l'inscription) et le message d'erreur, lus avec le champ. */
  protected descriptionMotDePasse(): string | null {
    const ids = [
      this.mode() === 'inscription' ? 'connexion-aide-mot-de-passe' : null,
      this.message(this.f.password) ? 'connexion-erreur-mot-de-passe' : null,
    ].filter((id) => id !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  }

  protected changerMode(mode: ModeConnexion): void {
    this.mode.set(mode);
    const champ =
      mode === 'inscription' ? this.f.first_name : mode === 'connexion' && this.modele().identifiant !== '' ? this.f.password : this.f.identifiant;
    afterNextRender(() => champ().focusBoundControl(), { injector: this.injector });
  }

  protected async envoyer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.occupe()) {
      return;
    }
    this.alerte.set(null);
    const accepte = await submit(this.f, () => this.action());
    if (!accepte || this.f().invalid()) {
      this.focusPremierEnFaute();
    }
  }

  protected async renvoyer(): Promise<void> {
    const envoi = this.envoiCourant();
    if (envoi === null || this.occupe()) {
      return;
    }
    this.alerte.set(null);
    this.renvoiEnCours.set(true);
    try {
      this.envoye(envoi.vers, await firstValueFrom(this.auth.oublie(envoi.vers, this.langue)));
      this.f.code().reset('');
    } catch (e) {
      this.alerte.set(alerteDepuis(erreurDepuis(e)));
    } finally {
      this.renvoiEnCours.set(false);
    }
  }

  /** Le jeton remis par la fenêtre de Google, vérifié par l'API. */
  protected async avecGoogle(credential: string): Promise<void> {
    if (this.googleEnCours()) {
      return;
    }
    this.alerte.set(null);
    this.googleEnCours.set(true);
    try {
      const { user, created } = await firstValueFrom(this.auth.google(credential, this.langue));
      this.reussite(user, created ? $localize`:@@connexion.compteCree:Compte créé.` : null);
    } catch (e) {
      this.alerte.set({ ...alerteDepuis(erreurDepuis(e)), google: true });
    } finally {
      this.googleEnCours.set(false);
    }
  }

  /** Après « email non confirmé » chez Google : « Mot de passe oublié » avec cet email, dont le lien confirme l'email. */
  protected oubliPour(email: string): void {
    this.modele.update((m) => ({ ...m, identifiant: email }));
    this.changerMode('oubli');
  }

  private async action(): Promise<null> {
    const saisie = this.modele();
    const identifiant = lireIdentifiant(saisie.identifiant);
    if (identifiant === null) {
      return null;
    }
    try {
      switch (this.mode()) {
        case 'connexion': {
          const { user } = await firstValueFrom(this.auth.connecter(identifiant.valeur, saisie.password));
          this.reussite(user, null);
          break;
        }
        case 'inscription': {
          const corps = {
            first_name: saisie.first_name.trim(),
            last_name: saisie.last_name.trim(),
            identifiant: identifiant.valeur,
            password: saisie.password,
            locale: this.langue,
          };
          const { user } = await firstValueFrom(this.auth.inscrire(corps));
          this.reussite(
            user,
            identifiant.type === 'email'
              ? $localize`:@@connexion.compteCreeEmail:Compte créé. Un lien de confirmation vient de partir à ${identifiant.valeur}:email:.`
              : $localize`:@@connexion.compteCree:Compte créé.`,
          );
          break;
        }
        case 'oubli': {
          if (!this.etapeCode()) {
            this.envoye(identifiant.valeur, await firstValueFrom(this.auth.oublie(identifiant.valeur, this.langue)));
            break;
          }
          const corps = { identifiant: identifiant.valeur, code: saisie.code.replace(/\D/g, ''), password: saisie.password };
          const { user } = await firstValueFrom(this.auth.nouveauMotDePasse(corps));
          this.reussite(
            user,
            user.email
              ? $localize`:@@connexion.motDePasseChange:Mot de passe changé.`
              : $localize`:@@connexion.motDePasseChangeSansEmail:Mot de passe changé. Ajoutez un email dans votre compte\u00a0: la prochaine fois, un lien suffira.`,
          );
          break;
        }
      }
    } catch (e) {
      this.echec(erreurDepuis(e), saisie);
    }
    return null;
  }

  private reussite(user: User, message: string | null): void {
    this.session.connecte(user);
    if (message !== null) {
      this.messages.afficher(message);
    }
    this.connecte.emit(user);
  }

  private envoye(vers: string, reponse: ReponseOubli): void {
    const minutes = reponse.canal === 'sms' ? Math.max(1, Math.round(reponse.expires_in / 60)) : MINUTES_LIEN;
    this.envoi.set({ canal: reponse.canal, vers, minutes });
    if (reponse.canal === 'sms') {
      // Les deux champs qui arrivent ne montrent pas d'erreur avant qu'on les ait remplis.
      this.f.code().reset();
      this.f.password().reset();
      afterNextRender(() => this.f.code().focusBoundControl(), { injector: this.injector });
    }
  }

  /** Les refus de champ vont sous leur champ ; le reste dans l'alerte. */
  private echec(erreur: ErreurApi, saisie: Saisie): void {
    const refus = Object.fromEntries(
      Object.entries(erreur.champs).flatMap(([nom, messages]) =>
        (CHAMPS as string[]).includes(nom) && messages[0] ? [[nom, { message: messages[0], valeur: saisie[nom as NomChamp] }]] : [],
      ),
    );
    if (Object.keys(refus).length > 0) {
      this.refus.set(refus);
      return;
    }
    const alerte = alerteDepuis(erreur);
    this.alerte.set(alerte);
    if (alerte.code === 'identifiants_invalides') {
      this.f.password().reset('');
      this.f.password().focusBoundControl();
    } else if (alerte.code === 'code_invalide' || alerte.code === 'code_expire' || alerte.code === 'trop_d_essais') {
      this.f.code().reset('');
      this.f.code().focusBoundControl();
    }
  }

  private refusPour(champ: NomChamp, valeur: string): { kind: string; message: string } | null {
    const r = this.refus()[champ];
    return r !== undefined && r.valeur === valeur ? { kind: 'serveur', message: r.message } : null;
  }

  private focusPremierEnFaute(): void {
    CHAMPS.map((nom) => this.champs[nom]())
      .find((etat) => !etat.hidden() && etat.invalid())
      ?.focusBoundControl();
  }

  private repartir(): void {
    this.alerte.set(null);
    this.refus.set({});
    this.envoi.set(null);
    this.voir.set(false);
    this.modele.update((m) => ({ ...m, code: '', password: '' }));
    this.f().reset();
  }
}
