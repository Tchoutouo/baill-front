import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { FormulaireConnexion, ModeConnexion } from '../../ui/connexion/formulaire-connexion';

/** Une adresse de ce site seulement : « /… », sans « // » ni « /\ » qui mèneraient ailleurs. */
export function retourSur(retour: string | undefined): string {
  return retour !== undefined && /^\/(?![/\\])/.test(retour) ? retour : '/compte';
}

/** Le mode demandé par l'adresse (« ?mode=inscription » ou « ?mode=oubli ») ; tout le reste ouvre la connexion. */
function modeDe(valeur: string | undefined): ModeConnexion {
  return valeur === 'inscription' || valeur === 'oubli' ? valeur : 'connexion';
}

const TITRES: Record<ModeConnexion, () => string> = {
  connexion: () => $localize`:@@entete.connexion:Se connecter`,
  inscription: () => $localize`:@@connexion.creerUnCompte:Créer un compte`,
  oubli: () => $localize`:@@connexion.motDePasseOublie:Mot de passe oublié`,
};

@Component({
  selector: 'bn-connexion',
  imports: [FormulaireConnexion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="connexion">
      <h1>{{ titre() }}</h1>
      <bn-formulaire-connexion [(mode)]="modeFormulaire" (connecte)="continuer()" />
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
  /** « inscription » ou « oubli » (paramètre « mode » de l'adresse), sinon la connexion. */
  readonly mode = input<string>();

  private readonly router = inject(Router);
  /** Le mode du formulaire : celui de l'adresse, puis celui qu'on choisit dans le formulaire. */
  protected readonly modeFormulaire = linkedSignal(() => modeDe(this.mode()));
  protected readonly titre = computed(() => TITRES[this.modeFormulaire()]());

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const titre = this.titre();
      untracked(() => seo.definir({ titre, chemin: '/connexion', indexer: false }));
    });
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
