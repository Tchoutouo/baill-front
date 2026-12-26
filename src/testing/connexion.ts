import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { User } from '../app/api/modeles';
import { ModeConnexion } from '../app/ui/connexion/formulaire-connexion';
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
