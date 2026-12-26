import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, LOCALE_ID, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EquipeApi } from '../../api/equipe.api';
import { erreurDepuis, estIndisponible } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { dateLongue } from '../../regles/dates';
import { Feuille } from '../../ui/feuille/feuille';
import { Pagination } from '../../ui/pagination/pagination';
import { Confirmer, contactLisible, MESSAGES_EQUIPE, nomComplet, nomRole, sessionPerdue } from './commun';
import { numeroPage } from './relecture';

/** Les chiffres d'une recherche par numéro ; moins de deux chiffres, c'est la liste complète. */
export function texteRecherche(saisie: string | null | undefined): string | null {
  const texte = (saisie ?? '').trim();
  // Avec « @ » ou une lettre, un morceau d'email, cherché tel quel (comme le back) ; sinon les chiffres du numéro.
  if (/[@\p{L}]/u.test(texte)) {
    return texte.length >= 2 ? texte : null;
  }
  const chiffres = texte.replace(/\D/g, '');
  return chiffres.length >= 2 ? chiffres : null;
}

/**
 * Les comptes, les plus récents d'abord, avec la recherche par numéro. La recherche et la page sont dans l'adresse
 * (`?telephone=69912&page=2`) : « Retour » et un lien partagé retrouvent la même liste.
 */
@Component({
  selector: 'bn-equipe-utilisateurs',
  imports: [Pagination, Feuille, Confirmer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <section class="page">
      <h1 i18n="@@equipe.utilisateurs">Utilisateurs</h1>
      <form class="recherche" role="search" novalidate (submit)="chercher($event)">
        <div class="champ">
          <label for="recherche-numero" i18n="@@equipe.numeroOuEmail">Numéro ou email</label>
          <input id="recherche-numero" type="search" autocomplete="off" [value]="saisie()" (input)="saisir($event)" />
        </div>
        <button type="submit" class="bouton principal" i18n="@@equipe.chercher">Chercher</button>
      </form>

      @if (liste.hasValue()) {
        @if (comptes().length === 0) {
          <p class="vide" i18n="@@equipe.utilisateurs.aucun">Aucun compte ne correspond à cette recherche.</p>
        } @else {
          <ul class="liste">
            @for (u of comptes(); track u.id) {
              <li class="utilisateur carte">
                <div class="qui">
                  <b>{{ nom(u) }}</b>&ngsp;<span class="numero">{{ contact(u) }}</span>
                </div>
                &ngsp;<div class="infos">
                  <span class="pill">{{ role(u) }}</span>&ngsp;<span class="pill" [class.ko]="u.status === 'bloque'" [class.on]="u.status !== 'bloque'">{{
                    etatCompte(u)
                  }}</span
                  >&ngsp;<span i18n="@@equipe.nAnnonces">{u.listings_count ?? 0, plural, =1 {1 annonce} other {{{ u.listings_count ?? 0 }} annonces}}</span>
                  @if (u.created_at) {
                    &ngsp;<span i18n="@@equipe.inscritLe">Inscrit le {{ date(u.created_at) }}</span>
                  }
                </div>
                @if (u.status === 'bloque') {
                  &ngsp;<button type="button" class="bouton" [disabled]="enCours()" (click)="debloquer(u)" i18n="@@equipe.debloquer">Débloquer</button>
                } @else if (u.role === 'annonceur') {
                  &ngsp;<button type="button" class="bouton danger" [disabled]="enCours()" (click)="demanderBlocage(u)" i18n="@@equipe.bloquer">Bloquer</button>
                }
              </li>
            }
          </ul>
          <bn-pagination [page]="numeroPage()" [derniere]="liste.value().meta.last_page" />
        }
      } @else if (liste.status() === 'error') {
        <div class="alerte" role="alert">
          <p i18n="@@equipe.utilisateurs.erreur">La liste des comptes n'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" class="bouton" (click)="liste.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@equipe.chargement">Chargement…</p>
      }
    </section>

    <bn-feuille #feuille titre="Bloquer le compte" i18n-titre="@@equipe.bloquerCompte" (fermee)="aBloquer.set(null)">
      @if (aBloquer(); as u) {
        <bn-confirmer
          [question]="question(u)"
          bouton="Bloquer"
          i18n-bouton="@@equipe.bloquer"
          [enCours]="enCours()"
          (confirmer)="bloquer(u)"
          (annuler)="fermer()"
        />
      }
    </bn-feuille>
  `,
  styles: `
    .recherche {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      max-width: 460px;
      margin-bottom: 16px;
    }
    .recherche .champ {
      flex: 1;
    }
    .recherche label {
      margin-top: 0;
    }
    .recherche .bouton {
      min-height: 46px;
    }
    .utilisateur {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px 12px;
    }
    .qui,
    .infos {
      grid-column: 1;
      overflow-wrap: anywhere;
    }
    .numero {
      color: var(--slate);
      white-space: nowrap;
    }
    .infos {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 8px;
      color: var(--slate);
      font-size: 13.5px;
    }
    .utilisateur .bouton {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
  `,
})
export class Utilisateurs {
  readonly telephone = input<string>();
  readonly page = input<string>();

  private readonly api = inject(EquipeApi);
  private readonly messages = inject(MessagesService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly locale = inject(LOCALE_ID);
  private readonly feuille = viewChild.required<Feuille>('feuille');

  protected readonly numeroPage = computed(() => numeroPage(this.page()));
  private readonly recherche = computed(() => texteRecherche(this.telephone()));
  protected readonly liste = rxResource({
    params: () => ({ telephone: this.recherche(), page: this.numeroPage() }),
    stream: ({ params }) => this.api.utilisateurs(params.telephone, params.page),
  });
  /** La page chargée, que bloquer et débloquer mettent à jour compte par compte. */
  protected readonly comptes = linkedSignal<User[]>(() => (this.liste.hasValue() ? this.liste.value().data : []));
  protected readonly saisie = linkedSignal(() => this.telephone() ?? '');

  protected readonly aBloquer = signal<User | null>(null);
  protected readonly enCours = signal(false);

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@equipe.utilisateurs:Utilisateurs`, chemin: '/equipe/utilisateurs', indexer: false });
  }

  protected nom(u: User): string {
    return nomComplet(u);
  }

  protected contact(u: User): string {
    return contactLisible(u);
  }

  protected role(u: User): string {
    return nomRole(u.role);
  }

  protected date(iso: string): string {
    return dateLongue(iso, this.locale);
  }

  protected etatCompte(u: User): string {
    return u.status === 'bloque' ? $localize`:@@equipe.bloque:Bloqué` : $localize`:@@equipe.actif:Actif`;
  }

  protected question(u: User): string {
    return MESSAGES_EQUIPE.questionBloquer(nomComplet(u));
  }

  protected saisir(e: Event): void {
    this.saisie.set((e.target as HTMLInputElement).value);
  }

  protected chercher(e: Event): void {
    e.preventDefault();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { telephone: texteRecherche(this.saisie()), page: null },
      queryParamsHandling: 'merge',
    });
  }

  protected demanderBlocage(u: User): void {
    this.aBloquer.set(u);
    this.feuille().ouvrir();
  }

  protected fermer(): void {
    this.feuille().fermer();
  }

  protected bloquer(u: User): void {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    this.api.bloquer(u.id).subscribe({
      next: (maj) => {
        this.fin();
        this.remplacer(u.id, maj);
        this.messages.afficher(MESSAGES_EQUIPE.bloque());
      },
      error: (e: unknown) => this.echec(e),
    });
  }

  protected debloquer(u: User): void {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    this.api.debloquer(u.id).subscribe({
      next: (maj) => {
        this.fin();
        this.remplacer(u.id, maj);
        this.messages.afficher(MESSAGES_EQUIPE.debloque());
      },
      error: (e: unknown) => this.echec(e),
    });
  }

  private fin(): void {
    this.enCours.set(false);
    this.fermer();
  }

  /** Le compte rendu par l'API remplace la ligne ; le nombre d'annonces, que l'API ne renvoie pas toujours, est gardé. */
  private remplacer(id: number, maj: User): void {
    this.comptes.update((liste) => liste.map((u) => (u.id === id ? { ...u, ...maj, listings_count: maj.listings_count ?? u.listings_count } : u)));
  }

  private echec(e: unknown): void {
    this.fin();
    const erreur = erreurDepuis(e);
    if (sessionPerdue(erreur, this.session, this.router)) {
      return;
    }
    const texte = erreur.statut === 403 ? MESSAGES_EQUIPE.membreEquipe() : estIndisponible(erreur) ? MESSAGES_EQUIPE.coupure() : MESSAGES_EQUIPE.actionImpossible();
    this.messages.afficher(texte, 'erreur');
  }
}
