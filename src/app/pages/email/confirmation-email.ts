import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../api/auth.api';
import { erreurDepuis } from '../../api/erreurs';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';

type Vue = 'chargement' | 'confirme' | 'invalide' | 'echec';

interface Lien {
  id: string | undefined;
  hash: string | undefined;
  expires: string | undefined;
  signature: string | undefined;
}

/**
 * Le lien de confirmation reçu par email : l'ouvrir confirme l'adresse, une fois par chargement, dans le navigateur.
 * Marche sans session ; une session de ce navigateur sur le même compte prend l'email confirmé, aucune autre.
 */
@Component({
  selector: 'bn-confirmation-email',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="connexion" [attr.aria-busy]="vue() === 'chargement' ? 'true' : null">
      @switch (vue()) {
        @case ('chargement') {
          <h1 i18n="@@email.chargement">Confirmation de votre email…</h1>
        }
        @case ('confirme') {
          <h1 i18n="@@email.confirme">Votre email est confirmé.</h1>
          @if (surCeCompte()) {
            <a class="principal" routerLink="/compte" i18n="@@email.allerAuCompte">Aller à mon compte</a>
          } @else {
            <a class="lien" routerLink="/" i18n="@@recherche.retour">Retour à l'accueil</a>
          }
        }
        @case ('invalide') {
          <h1 i18n="@@email.lienInvalide">Ce lien a expiré ou n'est plus valable. Demandez-en un nouveau depuis votre compte.</h1>
          <a class="lien" routerLink="/compte" i18n="@@compte.titre">Mon compte</a>
        }
        @default {
          <h1 i18n="@@email.echec">La confirmation n'a pas abouti.</h1>
          <button type="button" class="principal" [attr.aria-disabled]="enCours() ? 'true' : null" (click)="reessayer()" i18n="@@recherche.reessayer">Réessayer</button>
        }
      }
    </section>
  `,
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
      margin: 0;
      font-family: var(--f-display);
      font-size: 24px;
      font-weight: 800;
      line-height: 1.2;
      text-wrap: balance;
    }
    .principal {
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      width: 100%;
      min-height: 48px;
      margin-top: 20px;
      padding: 12px;
      border: 0;
      border-radius: 12px;
      background: var(--green);
      color: #fff;
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    .principal[aria-disabled='true'] {
      opacity: 0.6;
      cursor: progress;
    }
    .lien {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      margin-top: 16px;
      color: var(--green-deep);
      font-size: 15px;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 3px;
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
export class ConfirmationEmail {
  readonly id = input<string>();
  readonly hash = input<string>();
  /** Paramètres « expires » et « signature » de l'adresse, signés par l'API : rappelés tels quels. */
  readonly expires = input<string>();
  readonly signature = input<string>();

  private readonly auth = inject(AuthApi);
  private readonly session = inject(SessionService);
  protected readonly vue = signal<Vue>('chargement');
  protected readonly enCours = signal(false);
  /** La session de ce navigateur est sur le compte de ce lien. */
  protected readonly surCeCompte = signal(false);
  private lien: Lien | null = null;

  constructor() {
    // L'identifiant et la signature restent hors des balises de la page.
    inject(Seo).definir({ titre: $localize`:@@email.titre:Confirmation de l'email`, chemin: '/email', indexer: false });
    // Une fois par lien ouvert : les valeurs viennent de l'adresse, posées avant le premier rendu.
    effect(() => {
      const lien: Lien = { id: this.id(), hash: this.hash(), expires: this.expires(), signature: this.signature() };
      untracked(() => void this.confirmer(lien));
    });
  }

  protected reessayer(): void {
    if (!this.enCours() && this.lien !== null) {
      void this.confirmer(this.lien);
    }
  }

  private async confirmer(lien: Lien): Promise<void> {
    this.lien = lien;
    const { id, hash, expires, signature } = lien;
    if (!id || !hash || !expires || !signature) {
      this.vue.set('invalide');
      return;
    }
    this.enCours.set(true);
    this.vue.set('chargement');
    try {
      await firstValueFrom(this.auth.confirmerEmail(id, hash, expires, signature));
      const u = await this.session.verifierSession();
      if (u !== null && String(u.id) === id) {
        this.session.connecte({ ...u, email_verified: true });
        this.surCeCompte.set(true);
      }
      this.vue.set('confirme');
    } catch (e) {
      // Signature fausse ou expirée (403), adresse inconnue (404), email changé depuis (422) : ce lien ne vaut plus.
      const statut = erreurDepuis(e).statut;
      this.vue.set(statut === 403 || statut === 404 || statut === 422 ? 'invalide' : 'echec');
    } finally {
      this.enCours.set(false);
    }
  }
}
