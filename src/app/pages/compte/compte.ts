import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { email, FieldTree, form, FormField, maxLength, required, submit, TreeValidationResult, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi, CorpsMoi } from '../../api/auth.api';
import { ErreurApi, erreurDepuis } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { telephoneLisible } from '../../regles/telephone';
import { FeuilleConnexion, identifiantDe } from '../../ui/connexion/feuille-connexion';
import { Icone } from '../../ui/icone/icone';

interface Profil {
  first_name: string;
  last_name: string;
  email: string;
  locale: 'fr' | 'en';
}

type NomChamp = keyof Profil;

/** Comme le back : 60 caractères au plus pour le prénom et le nom. */
const MAX_NOM = 60;

@Component({
  selector: 'bn-compte',
  imports: [RouterLink, FormField, Icone, FeuilleConnexion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './compte.html',
  styleUrl: './compte.css',
})
export class Compte {
  private readonly auth = inject(AuthApi);
  private readonly messages = inject(MessagesService);
  protected readonly session = inject(SessionService);
  protected readonly lisible = telephoneLisible;
  private readonly feuilleConnexion = viewChild.required(FeuilleConnexion);

  /** Le compte d'avant une session expirée, le temps de la connexion : la page et la saisie restent derrière la feuille. */
  private readonly reconnexion = signal<User | null>(null);
  protected readonly compte = computed(() => this.session.utilisateur() ?? this.reconnexion());

  /** Le profil du compte ; une fois enregistré, il revient de l'API tel qu'elle l'a gardé. */
  private readonly modele = linkedSignal<User | null, Profil>({
    source: this.compte,
    computation: (u) => ({
      first_name: u?.first_name ?? '',
      last_name: u?.last_name ?? '',
      email: u?.email ?? '',
      locale: u?.locale === 'en' ? 'en' : 'fr',
    }),
  });

  protected readonly f = form(this.modele, (p) => {
    const prenom = $localize`:@@profil.prenomRequis:Indiquez votre prénom.`;
    const nom = $localize`:@@profil.nomRequis:Indiquez votre nom.`;
    required(p.first_name, { message: prenom });
    validate(p.first_name, ({ value }) => (value() !== '' && value().trim() === '' ? { kind: 'required', message: prenom } : null));
    maxLength(p.first_name, MAX_NOM);
    required(p.last_name, { message: nom });
    validate(p.last_name, ({ value }) => (value() !== '' && value().trim() === '' ? { kind: 'required', message: nom } : null));
    maxLength(p.last_name, MAX_NOM);
    email(p.email, { message: $localize`:@@compte.courrielInvalide:Adresse de courriel invalide, par exemple nom@exemple.com.` });
  });

  /** Dans l'ordre de la page, pour donner le focus au premier champ en faute. */
  private readonly champs: { [K in NomChamp]: FieldTree<Profil[K]> } = {
    first_name: this.f.first_name,
    last_name: this.f.last_name,
    email: this.f.email,
    locale: this.f.locale,
  };

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@compte.titre:Mon compte`, chemin: '/compte', indexer: false });
  }

  /** Le message sous le champ, une fois le champ quitté ou le formulaire envoyé. */
  protected message(champ: FieldTree<string>): string | null {
    const etat = champ();
    if (!etat.touched() || !etat.invalid()) {
      return null;
    }
    return etat.errors()[0]?.message ?? null;
  }

  protected async enregistrer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.f().submitting()) {
      return;
    }
    const accepte = await submit(this.f, () => this.envoyer());
    if (!accepte) {
      Object.values(this.champs)
        .find((c) => c().invalid())?.()
        .focusBoundControl();
    }
  }

  protected deconnecter(): void {
    void this.session.deconnecter();
  }

  private async envoyer(): Promise<TreeValidationResult> {
    const p = this.modele();
    const courriel = p.email.trim();
    const corps: CorpsMoi = { first_name: p.first_name.trim(), last_name: p.last_name.trim(), email: courriel === '' ? null : courriel, locale: p.locale };
    for (;;) {
      try {
        const u = await firstValueFrom(this.auth.modifierMoi(corps));
        this.session.connecte(u);
        this.reconnexion.set(null);
        this.messages.afficher($localize`:@@compte.enregistre:Profil enregistré.`);
        return null;
      } catch (e) {
        const erreur = erreurDepuis(e);
        if (erreur.statut !== 401) {
          return this.refus(erreur);
        }
        // La session a expiré côté API : la connexion dans une feuille, la page gardée derrière, puis le même profil.
        const avant = this.compte();
        this.reconnexion.set(avant);
        this.session.expiree();
        const apres = await this.feuilleConnexion().demander({ identifiant: identifiantDe(avant) });
        if (apres === null) {
          return null;
        }
        if (apres.id !== avant?.id) {
          // Un autre compte : ce profil-ci ne s'écrit pas sur le sien.
          this.reconnexion.set(null);
          this.messages.afficher($localize`:@@compte.autreCompte:Connecté avec un autre compte : le profil n'a pas été enregistré.`, 'erreur');
          return null;
        }
      }
    }
  }

  /** Un refus de l'API : les messages vont sous leurs champs, ou un message pour la page. */
  private refus(erreur: ErreurApi): TreeValidationResult {
    const parChamp = Object.entries(erreur.champs).flatMap(([nom, messages]) =>
      nom in this.champs && messages[0] ? [{ kind: 'serveur', message: messages[0], fieldTree: this.champs[nom as NomChamp] }] : [],
    );
    if (parChamp.length > 0) {
      return parChamp;
    }
    this.messages.afficher(
      $localize`:@@compte.echec:Le profil n'a pas pu être enregistré. Vérifiez votre connexion, puis réessayez.`,
      'erreur',
    );
    return null;
  }
}
