import { ChangeDetectionStrategy, Component, Injectable, input, model, output } from '@angular/core';
import { User } from '../app/api/modeles';
import { ModeConnexion } from '../app/ui/connexion/formulaire-connexion';
import { OptionsBouton } from '../app/ui/connexion/google';
import { brice } from './code-sms';

/** Remplace le vrai formulaire de connexion : un bouton « Connecté » émet `brice`. */
@Component({
  selector: 'bn-formulaire-connexion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="factice-mode">{{ mode() }}</p>
    <p class="factice-identifiant">{{ identifiant() }}</p>
    <button type="button" (click)="connecte.emit(brice)">Connecté</button>`,
})
export class FormulaireConnexionFactice {
  readonly mode = model<ModeConnexion>('connexion');
  readonly identifiant = input('');
  readonly connecte = output<User>();
  protected readonly brice = brice;
}

/** Remplace GoogleIdentite : aucun script, le bouton « s'affiche » et `repondre` joue la fenêtre de Google. */
@Injectable()
export class GoogleFactice {
  disponible = true;
  /** Ce que répond afficherBouton quand Google est disponible. */
  reponse = true;
  readonly appels: (OptionsBouton & { cible: HTMLElement })[] = [];
  private rappel: ((credential: string) => void) | null = null;

  async afficherBouton(cible: HTMLElement, options: OptionsBouton, rappel: (credential: string) => void): Promise<boolean> {
    this.appels.push({ ...options, cible });
    if (!this.disponible || !this.reponse) {
      return false;
    }
    this.rappel = rappel;
    return true;
  }

  repondre(credential: string): void {
    this.rappel?.(credential);
  }
}
