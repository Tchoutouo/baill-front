import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import { User } from '../../api/modeles';
import { pourSaisie } from '../../regles/telephone';
import { Feuille } from '../feuille/feuille';
import { FormulaireConnexion, ModeConnexion } from './formulaire-connexion';

/** Ce qui pré-remplit « Email ou numéro » : le numéro du compte, sinon son email. */
export function identifiantDe(u: User | null): string {
  if (u?.phone) {
    return pourSaisie(u.phone);
  }
  return u?.email ?? '';
}

const TITRES: Record<ModeConnexion, () => string> = {
  connexion: () => $localize`:@@connexion.feuille.connexion:Connectez-vous`,
  inscription: () => $localize`:@@connexion.feuille.inscription:Créez votre compte`,
  oubli: () => $localize`:@@connexion.motDePasseOublie:Mot de passe oublié`,
};

/**
 * Le formulaire de connexion dans une feuille, par-dessus la page : `demander()` répond le compte une fois connecté,
 * null si la feuille est fermée avant. Ce qui est en cours sur la page reste là ; l'action est rejouée ensuite.
 */
@Component({
  selector: 'bn-feuille-connexion',
  imports: [Feuille, FormulaireConnexion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bn-feuille #feuille [titre]="titre()" (fermee)="ferme()">
      @if (ouverte()) {
        <bn-formulaire-connexion class="contenu" [(mode)]="mode" [identifiant]="identifiant()" (connecte)="connecte($event)" />
      }
    </bn-feuille>
  `,
  styles: `
    /* Comme le contenu des autres feuilles (contact, signalement). */
    .contenu {
      display: block;
      padding: 16px 20px 24px;
    }
  `,
})
export class FeuilleConnexion {
  protected readonly ouverte = signal(false);
  protected readonly mode = signal<ModeConnexion>('connexion');
  protected readonly identifiant = signal('');
  /** Le titre suit le mode, qui peut changer dans la feuille. */
  protected readonly titre = computed(() => TITRES[this.mode()]());
  private readonly feuille = viewChild.required<Feuille>('feuille');
  private fin: ((compte: User | null) => void) | null = null;

  /** Ouvre la feuille ; l'email ou le numéro pré-rempli s'il est connu. */
  demander(options: { mode?: ModeConnexion; identifiant?: string | null } = {}): Promise<User | null> {
    // Une demande encore ouverte n'aboutira plus : elle répond null.
    this.terminer(null);
    this.mode.set(options.mode ?? 'connexion');
    this.identifiant.set(options.identifiant ?? '');
    return new Promise((resolve) => {
      this.fin = resolve;
      this.ouverte.set(true);
      this.feuille().ouvrir();
    });
  }

  /** Le formulaire : la session est ouverte, sur ce compte. */
  protected connecte(compte: User): void {
    const fin = this.fin;
    this.fin = null;
    this.feuille().fermer();
    fin?.(compte);
  }

  /** Échap, « Fermer », le fond, ou après la connexion. */
  protected ferme(): void {
    this.ouverte.set(false);
    this.terminer(null);
  }

  private terminer(compte: User | null): void {
    const fin = this.fin;
    this.fin = null;
    fin?.(compte);
  }
}
