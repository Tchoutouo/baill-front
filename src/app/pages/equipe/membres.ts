import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { EquipeApi } from '../../api/equipe.api';
import { erreurDepuis, estIndisponible } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { normaliserTelephone, telephoneLisible, validerTelephone } from '../../regles/telephone';
import { Feuille } from '../../ui/feuille/feuille';
import { Confirmer, MESSAGES_EQUIPE, nomComplet, nomRole, sessionPerdue } from './commun';

const INTERDIT = () => $localize`:@@equipe.membres.interdit:Impossible sur votre propre compte ou sur un super admin.`;

/** L'équipe (super admin) : les admins et les super admins, l'ajout d'un membre par son numéro, le retrait. */
@Component({
  selector: 'bn-equipe-membres',
  imports: [Feuille, Confirmer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <section class="page">
      <h1 i18n="@@equipe.membres">Équipe</h1>

      <form class="ajout carte" novalidate (submit)="ajouter($event)">
        <h2 i18n="@@equipe.membres.ajouter">Ajouter un membre</h2>
        <p class="meta" i18n="@@equipe.membres.aide">Le compte est créé s'il n'existe pas ; la personne se connectera avec un code reçu par SMS.</p>
        <label for="membre-numero" i18n="@@equipe.numero">Numéro</label>
        <input
          id="membre-numero"
          type="tel"
          inputmode="tel"
          autocomplete="off"
          [value]="numero()"
          [attr.aria-invalid]="erreurNumero() ? true : null"
          [attr.aria-describedby]="erreurNumero() ? 'membre-numero-erreur' : null"
          (input)="numero.set(valeur($event)); erreurNumero.set(null)"
        />
        @if (erreurNumero(); as erreur) {
          <p class="erreur" id="membre-numero-erreur">{{ erreur }}</p>
        }
        <label for="membre-prenom" i18n="@@equipe.prenom">Prénom</label>
        <input
          id="membre-prenom"
          autocomplete="off"
          [value]="prenom()"
          [attr.aria-invalid]="erreurPrenom() ? true : null"
          [attr.aria-describedby]="erreurPrenom() ? 'membre-prenom-erreur' : null"
          (input)="prenom.set(valeur($event)); erreurPrenom.set(null)"
        />
        @if (erreurPrenom(); as erreur) {
          <p class="erreur" id="membre-prenom-erreur">{{ erreur }}</p>
        }
        <label for="membre-nom" i18n="@@equipe.nom">Nom</label>
        <input
          id="membre-nom"
          autocomplete="off"
          [value]="nom()"
          [attr.aria-invalid]="erreurNom() ? true : null"
          [attr.aria-describedby]="erreurNom() ? 'membre-nom-erreur' : null"
          (input)="nom.set(valeur($event)); erreurNom.set(null)"
        />
        @if (erreurNom(); as erreur) {
          <p class="erreur" id="membre-nom-erreur">{{ erreur }}</p>
        }
        <div class="boutons">
          <button type="submit" class="bouton principal" [disabled]="enCours()" i18n="@@equipe.membres.ajouterBouton">Ajouter à l'équipe</button>
        </div>
      </form>

      @if (liste.hasValue()) {
        <ul class="liste">
          @for (m of liste.value(); track m.id) {
            <li class="membre carte">
              <div>
                <b>{{ nomDe(m) }}</b>&ngsp;<span class="numero">{{ lisible(m.phone) }}</span>&ngsp;<span class="pill">{{ role(m) }}</span>
              </div>
              @if (retirable(m)) {
                &ngsp;<button type="button" class="bouton danger" [disabled]="enCours()" (click)="demanderRetrait(m)" i18n="@@equipe.membres.retirer">Retirer de l'équipe</button>
              }
            </li>
          }
        </ul>
      } @else if (liste.status() === 'error') {
        <div class="alerte" role="alert">
          <p i18n="@@equipe.membres.erreur">La liste de l'équipe n'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" class="bouton" (click)="liste.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@equipe.chargement">Chargement…</p>
      }
    </section>

    <bn-feuille #feuille titre="Retirer de l'équipe" i18n-titre="@@equipe.membres.retirer" (fermee)="aRetirer.set(null)">
      @if (aRetirer(); as m) {
        <bn-confirmer
          [question]="question(m)"
          bouton="Retirer"
          i18n-bouton="@@equipe.membres.retirerBouton"
          [enCours]="enCours()"
          (confirmer)="retirer(m)"
          (annuler)="fermer()"
        />
      }
    </bn-feuille>
  `,
  styles: `
    .ajout {
      max-width: 460px;
      margin-bottom: 18px;
    }
    .ajout .meta {
      margin-bottom: 4px;
    }
    .membre {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      overflow-wrap: anywhere;
    }
    .numero {
      color: var(--slate);
      white-space: nowrap;
    }
  `,
})
export class Membres {
  private readonly api = inject(EquipeApi);
  private readonly messages = inject(MessagesService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly feuille = viewChild.required<Feuille>('feuille');

  protected readonly liste = rxResource({ stream: () => this.api.membres() });

  protected readonly numero = signal('');
  protected readonly prenom = signal('');
  protected readonly nom = signal('');
  protected readonly erreurNumero = signal<string | null>(null);
  protected readonly erreurPrenom = signal<string | null>(null);
  protected readonly erreurNom = signal<string | null>(null);
  protected readonly enCours = signal(false);
  protected readonly aRetirer = signal<User | null>(null);

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@equipe.membres:Équipe`, chemin: '/equipe/membres', indexer: false });
  }

  protected valeur(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected nomDe(m: User): string {
    return nomComplet(m);
  }

  protected lisible(phone: string): string {
    return telephoneLisible(phone);
  }

  protected role(m: User): string {
    return nomRole(m.role);
  }

  /** Ni un super admin, ni soi-même : l'API le refuserait. */
  protected retirable(m: User): boolean {
    return m.role !== 'super_admin' && m.id !== this.session.utilisateur()?.id;
  }

  protected question(m: User): string {
    const nom = nomComplet(m);
    return $localize`:@@equipe.membres.question:Retirer ${nom}:nom: de l'équipe\u00a0?`;
  }

  protected ajouter(e: Event): void {
    e.preventDefault();
    if (this.enCours()) {
      return;
    }
    const saisie = this.numero();
    const prenom = this.prenom().trim();
    const nom = this.nom().trim();
    const phone = normaliserTelephone(saisie);
    this.erreurNumero.set(
      saisie.trim() === '' ? $localize`:@@equipe.membres.numeroRequis:Indiquez le numéro.` : validerTelephone(saisie, true),
    );
    this.erreurPrenom.set(prenom === '' ? $localize`:@@equipe.membres.prenomRequis:Indiquez le prénom.` : null);
    this.erreurNom.set(nom === '' ? $localize`:@@equipe.membres.nomRequis:Indiquez le nom.` : null);
    if (this.erreurNumero() || this.erreurPrenom() || this.erreurNom() || phone === null) {
      return;
    }
    this.enCours.set(true);
    this.api.ajouterMembre({ phone, first_name: prenom, last_name: nom }).subscribe({
      next: (membre) => {
        this.enCours.set(false);
        const qui = membre.first_name ?? prenom;
        this.messages.afficher($localize`:@@equipe.membres.ajoute:${qui}:prenom: fait partie de l'équipe.`);
        this.numero.set('');
        this.prenom.set('');
        this.nom.set('');
        this.liste.reload();
      },
      error: (err: unknown) => {
        this.enCours.set(false);
        const erreur = erreurDepuis(err);
        if (sessionPerdue(erreur, this.session, this.router)) {
          return;
        }
        if (erreur.statut === 422) {
          // Les messages de l'API, champ par champ (le formulaire a déjà vérifié ce qu'il pouvait).
          this.erreurNumero.set(erreur.champs['phone']?.[0] ?? null);
          this.erreurPrenom.set(erreur.champs['first_name']?.[0] ?? null);
          this.erreurNom.set(erreur.champs['last_name']?.[0] ?? null);
          return;
        }
        this.messages.afficher(this.texteErreur(erreur.statut, estIndisponible(erreur)), 'erreur');
      },
    });
  }

  protected demanderRetrait(m: User): void {
    this.aRetirer.set(m);
    this.feuille().ouvrir();
  }

  protected fermer(): void {
    this.feuille().fermer();
  }

  protected retirer(m: User): void {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    this.api.retirerMembre(m.id).subscribe({
      next: () => {
        this.enCours.set(false);
        this.fermer();
        const qui = m.first_name ?? nomComplet(m);
        this.messages.afficher($localize`:@@equipe.membres.retire:${qui}:prenom: ne fait plus partie de l'équipe.`);
        this.liste.reload();
      },
      error: (err: unknown) => {
        this.enCours.set(false);
        this.fermer();
        const erreur = erreurDepuis(err);
        if (sessionPerdue(erreur, this.session, this.router)) {
          return;
        }
        this.messages.afficher(this.texteErreur(erreur.statut, estIndisponible(erreur)), 'erreur');
      },
    });
  }

  private texteErreur(statut: number, indisponible: boolean): string {
    if (statut === 403) {
      return INTERDIT();
    }
    return indisponible ? MESSAGES_EQUIPE.coupure() : MESSAGES_EQUIPE.actionImpossible();
  }
}
