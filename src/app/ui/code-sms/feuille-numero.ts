import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ErreurApi } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { Feuille } from '../feuille/feuille';
import { CodeSms } from './code-sms';

/** Ce numéro (+237…) est déjà confirmé par ce compte : pas de SMS à envoyer. */
export function numeroConfirme(u: User | null, e164: string): boolean {
  return u?.confirmed_phones?.includes(e164) ?? false;
}

/** Le numéro d'un refus 422 « numero_non_confirme » : celui que le serveur veut voir confirmé ; null pour un autre refus. */
export function numeroAConfirmer(e: ErreurApi): string | null {
  const phone = e.donnees['phone'];
  return e.statut === 422 && e.code === 'numero_non_confirme' && typeof phone === 'string' && phone !== '' ? phone : null;
}

let suivante = 0;

/**
 * La confirmation du numéro WhatsApp dans une feuille, par-dessus la page : `confirmer()` répond vrai une fois le
 * numéro confirmé, faux si la feuille est fermée avant. Ce qui est en cours sur la page reste là.
 */
@Component({
  selector: 'bn-feuille-numero',
  imports: [Feuille, CodeSms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bn-feuille #feuille titre="Confirmez votre numéro WhatsApp" i18n-titre="@@codeSms.confirmezWhatsapp" (fermee)="ferme()">
      <!-- Une demande par numéro : une nouvelle demande repart d'un code SMS neuf, à l'étape « Recevoir le code ». -->
      @for (d of demande(); track d.id) {
        <bn-code-sms class="contenu" [telephone]="d.telephone" (confirme)="confirme()" />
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
export class FeuilleNumero {
  /** La demande en cours : vide, ou un seul numéro. */
  protected readonly demande = signal<{ id: number; telephone: string }[]>([]);
  private readonly feuille = viewChild.required<Feuille>('feuille');
  private fin: ((confirme: boolean) => void) | null = null;

  /** Ouvre la feuille pour ce numéro (+237…). */
  confirmer(telephone: string): Promise<boolean> {
    // Une demande encore ouverte n'aboutira plus : elle répond faux.
    this.terminer(false);
    this.demande.set([{ id: ++suivante, telephone }]);
    return new Promise((resolve) => {
      this.fin = resolve;
      this.feuille().ouvrir();
    });
  }

  /** bn-code-sms : le numéro est confirmé, la session déjà à jour. */
  protected confirme(): void {
    const fin = this.fin;
    this.fin = null;
    this.feuille().fermer();
    fin?.(true);
  }

  /** Échap, « Fermer », le fond, ou après la confirmation. */
  protected ferme(): void {
    this.demande.set([]);
    this.terminer(false);
  }

  private terminer(confirme: boolean): void {
    const fin = this.fin;
    this.fin = null;
    fin?.(confirme);
  }
}
