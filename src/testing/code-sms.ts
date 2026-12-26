import { Component, input, output } from '@angular/core';
import { User } from '../app/api/modeles';

/** Le compte que la connexion simulée ouvre ; son numéro +237 677 00 11 22 est confirmé. */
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

/** À la place de la vraie confirmation du numéro par SMS : un bouton qui émet « confirme ». */
@Component({
  selector: 'bn-code-sms',
  template: `<button type="button" (click)="confirme.emit(compte)">Code bon</button>`,
})
export class CodeSmsFactice {
  readonly telephone = input.required<string>();
  readonly confirme = output<User>();
  protected readonly compte = brice;
}
