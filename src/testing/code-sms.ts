import { Component, input, output } from '@angular/core';
import { User } from '../app/api/modeles';

/** Le compte que la connexion simulée ouvre. */
export const brice: User = {
  id: 7,
  phone: '+237677001122',
  first_name: 'Brice',
  last_name: 'Talla',
  email: null,
  email_verified: false,
  confirmed_phones: ['+237677001122'],
  role: 'annonceur',
  locale: 'fr',
  created_at: null,
};

/** À la place de la vraie connexion par SMS : un bouton qui émet « connecte ». */
@Component({
  selector: 'bn-code-sms',
  template: `<button type="button" (click)="connecte.emit(compte)">Code bon</button>`,
})
export class CodeSmsFactice {
  readonly telephone = input<string | null>(null);
  readonly titreVerification = input(true);
  readonly connecte = output<User>();
  protected readonly compte = brice;
}
