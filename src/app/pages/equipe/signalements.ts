import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, LOCALE_ID, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { EquipeApi } from '../../api/equipe.api';
import { erreurDepuis, estIndisponible } from '../../api/erreurs';
import { Proprietaire, SignalementEquipe, StatutAnnonce } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { dateLongue } from '../../regles/dates';
import { telephoneLisible } from '../../regles/telephone';
import { Feuille } from '../../ui/feuille/feuille';
import { Pagination } from '../../ui/pagination/pagination';
import { Confirmer, contactLisible, MESSAGES_EQUIPE, nomComplet, nomEtat, nomMotif, NoteEquipe, sessionPerdue, teinteEtat } from './commun';
import { numeroPage } from './relecture';

type ActionSignalement =
  | { type: 'classer' | 'masquer' | 'retirer'; ref: string }
  | { type: 'bloquer'; bailleur: Proprietaire };

/** Les signalements ouverts, par annonce, ceux pour frais de visite en tête (ordre de l'API). */
@Component({
  selector: 'bn-equipe-signalements',
  imports: [RouterLink, Pagination, Feuille, NoteEquipe, Confirmer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <section class="page">
      <h1 i18n="@@equipe.signalements">Signalements</h1>
      @if (liste.hasValue()) {
        @if (elements().length === 0) {
          <p class="vide" i18n="@@equipe.signalements.vide">Aucun signalement ouvert.</p>
        } @else {
          <div class="liste">
            @for (s of elements(); track s.annonce.reference) {
              <article class="signalee carte">
                @if (s.visit_fee) {
                  <span class="frais pill ko" i18n="@@equipe.fraisDeVisite">Frais de visite</span>
                }
                <h2 class="ttl">{{ s.annonce.title }}</h2>
                <p class="meta">
                  {{ s.annonce.reference }}&ngsp;<span class="pill {{ teinte(s.annonce.status) }}">{{ etat(s) }}</span>
                  @if (s.since) {
                    &ngsp;<span i18n="@@equipe.depuis">Depuis le {{ date(s.since) }}</span>
                  }
                </p>
                <p class="meta">
                  <span i18n="@@equipe.annonce.bailleurSansDate">Bailleur&nbsp;: {{ nom(s.annonce.owner) }}, {{ contact(s.annonce.owner) }}</span>
                  @if (s.annonce.owner.status === 'bloque') {
                    &ngsp;<span class="pill ko" i18n="@@equipe.compteBloque">Compte bloqué</span>
                  }
                </p>
                <ul class="rapports">
                  @for (r of s.reports; track $index) {
                    <li>
                      <b>{{ motif(r.reason) }}</b>&ngsp;
                      @if (r.comment) {
                        <span class="commentaire">{{ r.comment }}</span>&ngsp;
                      }
                      <span class="meta">
                        @if (r.reporter_phone) {
                          {{ numero(r.reporter_phone) }}
                        } @else {
                          <ng-container i18n="@@equipe.sansNumero">Sans numéro</ng-container>
                        }
                        @if (r.created_at) {
                          &ngsp;<ng-container i18n="@@equipe.leDate">le {{ date(r.created_at) }}</ng-container>
                        }
                      </span>
                    </li>
                  }
                </ul>
                <div class="actions boutons">
                  <a class="bouton" [routerLink]="['/equipe/annonces', s.annonce.reference]" i18n="@@equipe.voirAnnonce">Voir l'annonce</a>
                  @if (s.annonce.status === 'en_ligne') {
                    <button type="button" class="bouton" (click)="ouvrir({ type: 'masquer', ref: s.annonce.reference })" i18n="@@equipe.masquer">Masquer</button>
                  }
                  @if (retirable(s.annonce.status)) {
                    <button type="button" class="bouton danger" (click)="ouvrir({ type: 'retirer', ref: s.annonce.reference })" i18n="@@equipe.retirer">Retirer</button>
                  }
                  @if (s.annonce.owner.status === 'actif') {
                    <button type="button" class="bouton danger" (click)="ouvrir({ type: 'bloquer', bailleur: s.annonce.owner })" i18n="@@equipe.bloquerBailleur">Bloquer le bailleur</button>
                  }
                  <button type="button" class="bouton principal" (click)="ouvrir({ type: 'classer', ref: s.annonce.reference })" i18n="@@equipe.classer">Classer</button>
                </div>
              </article>
            }
          </div>
          <bn-pagination [page]="numero_()" [derniere]="liste.value().meta.last_page" />
        }
      } @else if (liste.status() === 'error') {
        <div class="alerte" role="alert">
          <p i18n="@@equipe.signalements.erreur">Les signalements n'ont pas pu se charger. Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" class="bouton" (click)="liste.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@equipe.chargement">Chargement…</p>
      }
    </section>

    <bn-feuille #feuille [titre]="titreFeuille()" (fermee)="action.set(null)">
      @if (action(); as a) {
        @switch (a.type) {
          @case ('bloquer') {
            <bn-confirmer
              [question]="questionBloquer()"
              bouton="Bloquer"
              i18n-bouton="@@equipe.bloquer"
              [enCours]="enCours()"
              (confirmer)="confirmer()"
              (annuler)="fermer()"
            />
          }
          @case ('classer') {
            <bn-note-equipe bouton="Classer" i18n-bouton="@@equipe.classer" [enCours]="enCours()" (valider)="confirmer($event)" (annuler)="fermer()" />
          }
          @case ('masquer') {
            <bn-note-equipe
              bouton="Masquer l'annonce"
              i18n-bouton="@@equipe.masquerAnnonce"
              [danger]="true"
              [enCours]="enCours()"
              (valider)="confirmer($event)"
              (annuler)="fermer()"
            />
          }
          @case ('retirer') {
            <bn-note-equipe
              bouton="Retirer l'annonce"
              i18n-bouton="@@equipe.retirerAnnonce"
              [danger]="true"
              [enCours]="enCours()"
              (valider)="confirmer($event)"
              (annuler)="fermer()"
            />
          }
        }
      }
    </bn-feuille>
  `,
  styles: `
    .signalee {
      display: grid;
      gap: 4px;
    }
    .frais {
      justify-self: start;
    }
    .ttl {
      margin: 2px 0 0;
      font-size: 17px;
      overflow-wrap: anywhere;
    }
    .rapports {
      display: grid;
      gap: 8px;
      margin: 8px 0 0;
      padding: 10px 0 0;
      border-top: 1px solid var(--line);
      list-style: none;
      font-size: 14px;
    }
    .rapports li {
      display: grid;
      gap: 2px;
    }
    .commentaire {
      overflow-wrap: anywhere;
    }
    .rapports .meta {
      margin: 0;
      font-size: 13px;
    }
  `,
})
export class Signalements {
  readonly page = input<string>();

  private readonly api = inject(EquipeApi);
  private readonly messages = inject(MessagesService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly feuille = viewChild.required<Feuille>('feuille');

  protected readonly numero_ = computed(() => numeroPage(this.page()));
  protected readonly liste = rxResource({ params: () => this.numero_(), stream: ({ params }) => this.api.signalements(params) });
  /** La page chargée, que les actions mettent à jour sans tout relire. */
  protected readonly elements = linkedSignal<SignalementEquipe[]>(() => (this.liste.hasValue() ? this.liste.value().data : []));

  protected readonly action = signal<ActionSignalement | null>(null);
  protected readonly enCours = signal(false);

  protected readonly titreFeuille = computed(() => {
    switch (this.action()?.type) {
      case 'bloquer':
        return $localize`:@@equipe.bloquerCompte:Bloquer le compte`;
      case 'classer':
        return $localize`:@@equipe.classerTitre:Classer les signalements`;
      case 'masquer':
        return $localize`:@@equipe.masquerAnnonce:Masquer l'annonce`;
      case 'retirer':
        return $localize`:@@equipe.retirerAnnonce:Retirer l'annonce`;
      default:
        return '';
    }
  });

  protected readonly questionBloquer = computed(() => {
    const a = this.action();
    return a?.type === 'bloquer' ? MESSAGES_EQUIPE.questionBloquer(nomComplet(a.bailleur)) : '';
  });

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@equipe.signalements:Signalements`, chemin: '/equipe/signalements', indexer: false });
  }

  protected etat(s: SignalementEquipe): string {
    return nomEtat(s.annonce.status, s.annonce.hidden_reason);
  }

  protected teinte(statut: StatutAnnonce): string {
    return teinteEtat(statut);
  }

  protected retirable(statut: StatutAnnonce): boolean {
    return statut !== 'retiree' && statut !== 'en_attente';
  }

  protected motif = nomMotif;

  protected nom(p: Proprietaire): string {
    return nomComplet(p);
  }

  protected contact(p: Proprietaire): string {
    return contactLisible(p);
  }

  /** Le numéro de la personne qui a signalé. */
  protected numero(phone: string): string {
    return telephoneLisible(phone);
  }

  protected date(iso: string): string {
    return dateLongue(iso, this.locale);
  }

  protected ouvrir(a: ActionSignalement): void {
    this.action.set(a);
    this.feuille().ouvrir();
  }

  protected fermer(): void {
    this.feuille().fermer();
  }

  protected confirmer(note?: string): void {
    const a = this.action();
    if (a === null || this.enCours()) {
      return;
    }
    this.enCours.set(true);
    const fin = () => {
      this.enCours.set(false);
      this.fermer();
    };
    const echec = (e: unknown, interdit: string) => {
      fin();
      const erreur = erreurDepuis(e);
      if (sessionPerdue(erreur, this.session, this.router)) {
        return;
      }
      const texte = erreur.statut === 403 ? interdit : estIndisponible(erreur) ? MESSAGES_EQUIPE.coupure() : MESSAGES_EQUIPE.actionImpossible();
      this.messages.afficher(texte, 'erreur');
    };
    switch (a.type) {
      case 'bloquer':
        this.api.bloquer(a.bailleur.id).subscribe({
          next: () => {
            fin();
            this.messages.afficher(MESSAGES_EQUIPE.bloque());
            // Ses annonces ont été masquées : la liste est relue.
            this.liste.reload();
          },
          error: (e: unknown) => echec(e, MESSAGES_EQUIPE.membreEquipe()),
        });
        return;
      case 'classer':
        this.api.classer(a.ref, note).subscribe({
          next: () => {
            fin();
            this.elements.update((liste) => liste.filter((s) => s.annonce.reference !== a.ref));
            this.messages.afficher($localize`:@@equipe.classesFait:Signalements classés.`);
          },
          error: (e: unknown) => echec(e, MESSAGES_EQUIPE.actionImpossible()),
        });
        return;
      case 'masquer':
      case 'retirer':
        this.api.decider(a.ref, a.type, note === undefined ? undefined : { text: note }).subscribe({
          next: (annonce) => {
            fin();
            this.elements.update((liste) =>
              liste.map((s) =>
                s.annonce.reference === a.ref ? { ...s, annonce: { ...s.annonce, status: annonce.status, hidden_reason: annonce.hidden_reason } } : s,
              ),
            );
            this.messages.afficher(a.type === 'masquer' ? MESSAGES_EQUIPE.masquee() : MESSAGES_EQUIPE.retiree());
          },
          error: (e: unknown) => echec(e, MESSAGES_EQUIPE.actionImpossible()),
        });
        return;
    }
  }
}
