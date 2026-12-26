import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { User } from '../../api/modeles';
import { Feuille } from '../feuille/feuille';
import { CodeSms } from './code-sms';

/**
 * La connexion par code SMS dans une feuille, quand une action du bailleur reçoit 401 : `demander()` répond le compte
 * une fois connecté, null si la feuille est fermée avant. L'action est alors rejouée telle quelle.
 */
@Component({
  selector: 'bn-feuille-code',
  imports: [Feuille, CodeSms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bn-feuille #feuille titre="Vérifiez votre numéro" i18n-titre="@@codeSms.verifiez" (fermee)="ferme()">
      @if (ouverte()) {
        <bn-code-sms class="contenu" [telephone]="telephone()" [titreVerification]="false" (connecte)="connecte($event)" />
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
export class FeuilleCode {
  protected readonly ouverte = signal(false);
  protected readonly telephone = signal<string | null>(null);
  private readonly feuille = viewChild.required<Feuille>('feuille');
  private fin: ((compte: User | null) => void) | null = null;

  /** Ouvre la feuille, le numéro pré-rempli s'il est connu. */
  demander(telephone: string | null): Promise<User | null> {
    // Une demande encore ouverte n'aboutira plus : elle répond null.
    this.terminer(null);
    this.telephone.set(telephone);
    return new Promise((resolve) => {
      this.fin = resolve;
      this.ouverte.set(true);
      this.feuille().ouvrir();
    });
  }

  /** bn-code-sms : la session est ouverte, sur ce compte. */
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
