import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { CodeSms } from '../../ui/code-sms/code-sms';

/** Une adresse de ce site seulement : « /… », sans « // » ni « /\ » qui mèneraient ailleurs. */
export function retourSur(retour: string | undefined): string {
  return retour !== undefined && /^\/(?![/\\])/.test(retour) ? retour : '/compte';
}

@Component({
  selector: 'bn-connexion',
  imports: [CodeSms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="connexion">
      <h1 i18n="@@entete.connexion">Se connecter</h1>
      <bn-code-sms (connecte)="continuer()" />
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
      margin: 0 0 20px;
      font-family: var(--f-display);
      font-size: 28px;
      font-weight: 800;
      line-height: 1.1;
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
export class Connexion {
  /** La page à retrouver après la connexion (paramètre « retour » de l'adresse). */
  readonly retour = input<string>();

  private readonly router = inject(Router);

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@entete.connexion:Se connecter`, chemin: '/connexion', indexer: false });
    // Déjà connecté (un favori, le bouton Retour) : rien à faire ici.
    void inject(SessionService)
      .verifierSession()
      .then((u) => {
        if (u) {
          this.continuer();
        }
      });
  }

  /** La page de connexion sort de l'historique : « Retour » ne la remontre pas. */
  protected continuer(): void {
    void this.router.navigateByUrl(retourSur(this.retour()), { replaceUrl: true });
  }
}
