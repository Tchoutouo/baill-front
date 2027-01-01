import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, Injector, input, LOCALE_ID, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ActionBailleur, BailleurApi } from '../../api/bailleur.api';
import { ErreurApi, erreurDepuis, estIndisponible } from '../../api/erreurs';
import { AnnonceBailleur } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { dateCourte, dateLongue } from '../../regles/dates';
import { lieuAnnonce } from '../../regles/etiquettes';
import { estAnglais } from '../../regles/langue';
import { lienAide } from '../../regles/whatsapp';
import { FeuilleConnexion, identifiantDe } from '../../ui/connexion/feuille-connexion';
import { Feuille } from '../../ui/feuille/feuille';
import { Icone } from '../../ui/icone/icone';
import { Photo } from '../../ui/photo/photo';

/** Ce que le bailleur peut faire d'une annonce ; « Retirer » vaut pour toutes celles de la liste. */
export interface ActionsPossibles {
  libre: boolean;
  louee: boolean;
  modifier: 'modifier' | 'renvoyer' | null;
}

/** Les règles du back : une annonce masquée par l'équipe ne se remet pas en ligne, une refusée se modifie et se renvoie. */
export function actionsPossibles(a: AnnonceBailleur): ActionsPossibles {
  switch (a.status) {
    case 'en_attente':
      return { libre: false, louee: false, modifier: 'modifier' };
    case 'en_ligne':
      return { libre: true, louee: true, modifier: 'modifier' };
    case 'masquee':
      return a.hidden_reason === 'equipe' ? { libre: false, louee: false, modifier: null } : { libre: true, louee: true, modifier: 'modifier' };
    case 'louee':
      return { libre: true, louee: false, modifier: 'modifier' };
    case 'refusee':
      return { libre: false, louee: false, modifier: 'renvoyer' };
    default:
      return { libre: false, louee: false, modifier: null };
  }
}

const FAIT: Partial<Record<ActionBailleur, () => string>> = {
  libre: () => $localize`:@@mesAnnonces.libreFait:C'est noté\u00a0: l'annonce est en ligne.`,
  louee: () => $localize`:@@mesAnnonces.loueeFait:C'est noté\u00a0: l'annonce est marquée louée.`,
  retirer: () => $localize`:@@mesAnnonces.retireeFait:Annonce retirée.`,
};
const masqueeParEquipe = () => $localize`:@@mesAnnonces.masqueeParEquipe:Votre annonce a été masquée par notre équipe.`;
const actionImpossible = () => $localize`:@@mesAnnonces.actionImpossible:Cette action n'est pas possible pour cette annonce.`;
const coupure = () => $localize`:@@mesAnnonces.coupure:L'action n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.`;

/**
 * Mes annonces : l'état de chacune, ses compteurs et ce qu'on peut en faire. Une action qui reçoit 401 ouvre la
 * connexion par code, puis repart telle quelle.
 */
@Component({
  selector: 'bn-mes-annonces',
  imports: [RouterLink, Feuille, FeuilleConnexion, Icone, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mes-annonces.html',
  styleUrl: './mes-annonces.css',
})
export class MesAnnonces {
  /** ?envoyee=BN-4821 : l'annonce que la page de publication vient d'envoyer. */
  readonly envoyee = input<string>();

  private readonly api = inject(BailleurApi);
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly locale = inject(LOCALE_ID);
  private readonly referentiel = inject(ReferentielService);

  /** null pendant le premier chargement. */
  protected readonly annonces = signal<AnnonceBailleur[] | null>(null);
  protected readonly erreur = signal(false);
  /** La référence de l'annonce dont une action est en route : les autres attendent. */
  protected readonly enCours = signal<string | null>(null);
  protected readonly lienAide = lienAide(inject(AIDE_WHATSAPP));
  protected readonly actions = actionsPossibles;

  private readonly feuilleRetrait = viewChild.required<Feuille>('feuilleRetrait');
  private readonly feuilleConnexion = viewChild.required(FeuilleConnexion);
  private aRetirer: AnnonceBailleur | null = null;

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@compte.annonces:Mes annonces`, chemin: '/compte/annonces', indexer: false });
    void this.charger();
  }

  /** Lit la liste ; relue après un refus, elle remplace l'ancienne sans repasser par « Chargement ». */
  protected async charger(): Promise<void> {
    this.erreur.set(false);
    try {
      this.annonces.set(await firstValueFrom(this.api.liste()));
    } catch (e) {
      if (erreurDepuis(e).statut === 401) {
        // La session a expiré côté API : la connexion, puis retour ici.
        this.session.expiree();
        void this.router.navigateByUrl('/connexion?retour=%2Fcompte%2Fannonces');
        return;
      }
      // Une relecture qui échoue laisse la liste affichée.
      this.erreur.set(this.annonces() === null);
    }
  }

  protected async agir(a: AnnonceBailleur, quoi: ActionBailleur): Promise<void> {
    if (this.enCours() !== null) {
      return;
    }
    this.enCours.set(a.reference);
    try {
      for (;;) {
        try {
          const nouvelle = await firstValueFrom(this.api.action(a.reference, quoi));
          this.annonces.update((liste) =>
            quoi === 'retirer'
              ? (liste ?? []).filter((x) => x.reference !== a.reference)
              : (liste ?? []).map((x) => (x.reference === a.reference ? nouvelle : x)),
          );
          this.messages.afficher(FAIT[quoi]?.() ?? '');
          if (quoi === 'retirer') {
            // Le bouton qui avait le focus a disparu avec l'annonce.
            this.focusTitre();
          }
          return;
        } catch (e) {
          const erreur = erreurDepuis(e);
          if (erreur.statut !== 401) {
            this.refus(erreur);
            return;
          }
          // Le numéro ou l'email du compte, lu avant d'oublier la session, pré-remplit la connexion.
          const identifiant = identifiantDe(this.session.utilisateur());
          this.session.expiree();
          if (!(await this.feuilleConnexion().demander({ identifiant }))) {
            return;
          }
        }
      }
    } finally {
      this.enCours.set(null);
    }
  }

  protected demanderRetrait(a: AnnonceBailleur): void {
    this.aRetirer = a;
    this.feuilleRetrait().ouvrir();
  }

  protected confirmerRetrait(): void {
    const a = this.aRetirer;
    this.feuilleRetrait().fermer();
    if (a) {
      void this.agir(a, 'retirer');
    }
  }

  protected annulerRetrait(): void {
    this.feuilleRetrait().fermer();
  }

  protected retraitFerme(): void {
    this.aRetirer = null;
  }

  /** « 20 décembre 2026 ». */
  /** « Akwa, Douala » : ses annonces peuvent être dans plusieurs villes. */
  protected lieu(a: AnnonceBailleur): string {
    return lieuAnnonce(a, this.referentiel);
  }

  protected jour(iso: string): string {
    return dateLongue(iso, this.locale);
  }

  /** « dim. 3 janv. » : au milieu d'une phrase française, le jour s'écrit sans majuscule. */
  protected avantLe(iso: string): string {
    const d = dateCourte(iso, this.locale);
    return estAnglais(this.locale) ? d : d.charAt(0).toLocaleLowerCase(this.locale) + d.slice(1);
  }

  /** Un refus de l'API : l'état affiché était sans doute dépassé, la liste est relue. */
  private refus(e: ErreurApi): void {
    if (e.statut === 409 || e.statut === 404) {
      this.messages.afficher(e.code === 'masquee_par_equipe' ? masqueeParEquipe() : actionImpossible(), 'erreur');
      void this.charger();
      return;
    }
    this.messages.afficher(estIndisponible(e) || !e.message ? coupure() : e.message, 'erreur');
  }

  private focusTitre(): void {
    afterNextRender(() => this.hote.nativeElement.querySelector<HTMLElement>('h1')?.focus(), { injector: this.injector });
  }
}
