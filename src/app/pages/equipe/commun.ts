import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ErreurApi } from '../../api/erreurs';
import { Motif, RaisonMasquage, Role, StatutAnnonce } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { telephoneLisible } from '../../regles/telephone';

/** « Brice Talla » ; sans nom, le contact. */
export function nomComplet(p: { first_name: string | null; last_name: string | null; phone: string | null; email?: string | null }): string {
  return [p.first_name, p.last_name].filter((n) => n && n.trim() !== '').join(' ') || contactLisible(p);
}

/** Le numéro lisible ; un compte créé avec Google ou un email peut ne pas en avoir : son email, sinon « — ». */
export function contactLisible(p: { phone: string | null; email?: string | null }): string {
  return p.phone ? telephoneLisible(p.phone) : p.email || '—';
}

/** L'état d'une annonce, pour l'équipe : le masquage dit par qui. */
export function nomEtat(statut: StatutAnnonce, raison: RaisonMasquage | null): string {
  switch (statut) {
    case 'en_attente':
      return $localize`:@@mesAnnonces.enAttente:En attente de relecture`;
    case 'en_ligne':
      return $localize`:@@mesAnnonces.enLigne:En ligne`;
    case 'refusee':
      return $localize`:@@mesAnnonces.refusee:Refusée`;
    case 'masquee':
      return raison === 'equipe'
        ? $localize`:@@equipe.masqueeEquipe:Masquée par l'équipe`
        : $localize`:@@equipe.masqueeDisponibilite:Masquée faute de confirmation`;
    case 'louee':
      return $localize`:@@mesAnnonces.louee:Louée`;
    case 'retiree':
      return $localize`:@@equipe.retiree:Retirée`;
    case 'brouillon':
      return $localize`:@@equipe.brouillon:Brouillon`;
  }
}

/** La couleur de l'étiquette d'état, comme dans « Mes annonces ». */
export function teinteEtat(statut: StatutAnnonce): 'on' | 'wait' | 'ko' | '' {
  switch (statut) {
    case 'en_ligne':
      return 'on';
    case 'en_attente':
    case 'louee':
      return 'wait';
    case 'refusee':
    case 'masquee':
      return 'ko';
    default:
      return '';
  }
}

/** Les motifs d'un signalement, avec les mots du formulaire que les visiteurs remplissent. */
export function nomMotif(m: Motif): string {
  switch (m) {
    case 'frais_de_visite':
      return $localize`:@@signalement.fraisDeVisite:On m'a demandé de payer la visite`;
    case 'deja_loue':
      return $localize`:@@signalement.dejaLoue:Le logement est déjà loué`;
    case 'prix_faux':
      return $localize`:@@signalement.prixFaux:Le prix n'est pas le bon`;
    case 'photos_fausses':
      return $localize`:@@signalement.photosFausses:Les photos ne correspondent pas`;
    case 'arnaque':
      return $localize`:@@signalement.arnaque:Arnaque ou faux bailleur`;
    case 'autre':
      return $localize`:@@signalement.autre:Autre`;
  }
}

export function nomRole(r: Role): string {
  switch (r) {
    case 'super_admin':
      return $localize`:@@equipe.role.superAdmin:Super admin`;
    case 'admin':
      return $localize`:@@equipe.role.admin:Admin`;
    case 'annonceur':
      return $localize`:@@equipe.role.annonceur:Annonceur`;
  }
}

export const MESSAGES_EQUIPE = {
  coupure: () => $localize`:@@equipe.coupure:L'action n'a pas abouti. Vérifiez votre connexion, puis réessayez.`,
  actionImpossible: () => $localize`:@@equipe.actionImpossible:Cette action n'est pas possible dans l'état actuel de l'annonce.`,
  membreEquipe: () => $localize`:@@equipe.membreEquipe:Impossible\u00a0: c'est un membre de l'équipe.`,
  bloque: () => $localize`:@@equipe.compteBloqueFait:Compte bloqué.`,
  debloque: () => $localize`:@@equipe.compteDebloqueFait:Compte débloqué.`,
  masquee: () => $localize`:@@equipe.masqueeFait:Annonce masquée.`,
  retiree: () => $localize`:@@equipe.retireeFait:Annonce retirée.`,
  remise: () => $localize`:@@equipe.remiseFait:Annonce remise en ligne.`,
  questionBloquer: (nom: string) =>
    $localize`:@@equipe.questionBloquer:Bloquer ${nom}:nom:\u00a0? Il ne pourra plus se connecter, et ses annonces en ligne seront masquées.`,
};

/** La session a expiré côté API : l'oublier ici, puis repasser par la connexion, qui ramènera à cette page. */
export function versConnexion(session: SessionService, router: Router): void {
  session.expiree();
  void router.navigateByUrl(`/connexion?retour=${encodeURIComponent(router.url)}`);
}

/** Vrai pour une erreur que la page a traitée en renvoyant vers la connexion. */
export function sessionPerdue(e: ErreurApi, session: SessionService, router: Router): boolean {
  if (e.statut !== 401) {
    return false;
  }
  versConnexion(session, router);
  return true;
}

let compteur = 0;

/** Le contenu d'une feuille d'action : une note interne facultative, le bouton de l'action et « Annuler ». */
@Component({
  selector: 'bn-note-equipe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <form class="dans-feuille" novalidate (submit)="envoyer($event)">
      <label [for]="id" i18n="@@equipe.note">Note interne (facultatif)</label>
      <textarea [id]="id" rows="3" maxlength="300" [value]="note()" (input)="note.set(valeur($event))"></textarea>
      <div class="boutons">
        <button type="submit" class="bouton" [class.principal]="!danger()" [class.danger]="danger()" [class.plein]="danger()" [disabled]="enCours()">
          {{ bouton() }}
        </button>
        <button type="button" class="bouton" (click)="annuler.emit()" i18n="@@equipe.annuler">Annuler</button>
      </div>
    </form>
  `,
})
export class NoteEquipe {
  readonly bouton = input.required<string>();
  readonly danger = input(false);
  readonly enCours = input(false);
  /** La note sans les espaces autour ; undefined si elle est vide. */
  readonly valider = output<string | undefined>();
  readonly annuler = output<void>();

  protected readonly id = `note-equipe-${++compteur}`;
  protected readonly note = signal('');

  protected valeur(e: Event): string {
    return (e.target as HTMLTextAreaElement).value;
  }

  protected envoyer(e: Event): void {
    e.preventDefault();
    const note = this.note().trim();
    this.valider.emit(note === '' ? undefined : note);
  }
}

/** Le contenu d'une feuille de confirmation : la question, le bouton de l'action et « Annuler ». */
@Component({
  selector: 'bn-confirmer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  styles: `
    .question {
      margin: 4px 0 0;
      font-size: 15px;
      line-height: 1.45;
    }
  `,
  template: `
    <div class="dans-feuille">
      <p class="question">{{ question() }}</p>
      <div class="boutons">
        <button type="button" class="bouton danger plein" [disabled]="enCours()" (click)="confirmer.emit()">{{ bouton() }}</button>
        <button type="button" class="bouton" (click)="annuler.emit()" i18n="@@equipe.annuler">Annuler</button>
      </div>
    </div>
  `,
})
export class Confirmer {
  readonly question = input.required<string>();
  readonly bouton = input.required<string>();
  readonly enCours = input(false);
  readonly confirmer = output<void>();
  readonly annuler = output<void>();
}
