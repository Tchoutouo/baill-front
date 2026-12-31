import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, LOCALE_ID, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { map, Observable } from 'rxjs';
import { EquipeApi } from '../../api/equipe.api';
import { erreurDepuis, estIndisponible } from '../../api/erreurs';
import { QuartierPropose } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { dateLongue } from '../../regles/dates';
import { erreurNomQuartier, nomDeQuartier } from '../../regles/annonce-form';
import { Feuille } from '../../ui/feuille/feuille';
import { ChoixListe, EntreeListe } from '../publier/choix-liste';
import { ComptesEquipe } from './comptes-equipe';
import { Confirmer, MESSAGES_EQUIPE, sessionPerdue } from './commun';

/** La proposition ouverte, ce qu'on y fait, et sa ville. */
interface Ouverte {
  id: number;
  action: 'valider' | 'rattacher';
  ville: string;
}

/**
 * Les quartiers tapés par les bailleurs, groupés par ville (conception 5.10). « Valider » les fait entrer dans la liste
 * sous un nom corrigé au besoin, « Rattacher à… » en fait une autre écriture d'un quartier de la liste, « Refuser »
 * les laisse hors de la liste. Chaque action retire la ligne, le dit, et remet à jour le nombre du menu.
 */
@Component({
  selector: 'bn-equipe-quartiers',
  imports: [Feuille, Confirmer, ChoixListe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './equipe.css',
  template: `
    <section class="page">
      <h1 i18n="@@equipe.quartiers.titre">Quartiers proposés</h1>
      @if (liste.hasValue()) {
        @for (g of groupes(); track g.slug) {
          <section class="ville" [attr.aria-labelledby]="'ville-' + g.slug">
            <h2 [id]="'ville-' + g.slug">{{ g.nom }}</h2>
            <ul class="liste">
              @for (q of g.propositions; track q.id) {
                <li class="proposition carte">
                  <p class="tete">
                    <b>{{ q.name }}</b>&ngsp;<span class="meta" i18n="@@equipe.nAnnonces"
                      >{q.listings, plural, =1 {1 annonce} other {{{ q.listings }} annonces}}</span
                    >&ngsp;<span class="meta" i18n="@@equipe.depuis">Depuis le {{ date(q.since) }}</span>
                  </p>
                  @if (ouverte()?.id === q.id && ouverte()?.action === 'valider') {
                    <form novalidate (submit)="valider($event, q)">
                      <label [for]="'nom-' + q.id" i18n="@@publier.nomQuartier">Nom du quartier</label>
                      <input
                        [id]="'nom-' + q.id"
                        type="text"
                        autocomplete="off"
                        autocapitalize="words"
                        [value]="nom()"
                        [attr.aria-invalid]="erreur() ? true : null"
                        [attr.aria-describedby]="erreur() ? 'erreur-' + q.id : null"
                        (input)="nom.set(valeur($event)); erreur.set(null)"
                      />
                      @if (erreur(); as e) {
                        <p class="erreur" [id]="'erreur-' + q.id">{{ e }}</p>
                      }
                      <div class="boutons">
                        <button type="submit" class="bouton principal" [disabled]="enCours()" i18n="@@equipe.quartiers.valider">Valider</button>
                        <button type="button" class="bouton" (click)="fermer()" i18n="@@equipe.annuler">Annuler</button>
                      </div>
                    </form>
                  } @else if (ouverte()?.id === q.id && ouverte()?.action === 'rattacher') {
                    <form novalidate (submit)="rattacher($event, q)">
                      <label [for]="'cible-' + q.id" i18n="@@equipe.quartiers.cible">Quartier de la liste</label>
                      <bn-choix-liste
                        [idChamp]="'cible-' + q.id"
                        libelleListe="Quartiers"
                        i18n-libelleListe="@@publier.quartiers"
                        placeholder="Chercher un quartier"
                        i18n-placeholder="@@publier.chercherQuartier"
                        messageAucun="Aucun quartier ne correspond. Vérifiez l'orthographe."
                        i18n-messageAucun="@@publier.aucunQuartier"
                        [entrees]="cibles()"
                        [value]="cible()"
                        (valueChange)="cible.set($event); erreur.set(null)"
                        [decrit]="erreur() ? 'erreur-' + q.id : null"
                      >
                        @if (erreur(); as e) {
                          <p class="erreur" [id]="'erreur-' + q.id">{{ e }}</p>
                        }
                      </bn-choix-liste>
                      <div class="boutons">
                        <button type="submit" class="bouton principal" [disabled]="enCours()" i18n="@@equipe.quartiers.rattacherBouton">Rattacher</button>
                        <button type="button" class="bouton" (click)="fermer()" i18n="@@equipe.annuler">Annuler</button>
                      </div>
                    </form>
                  } @else {
                    <div class="boutons">
                      <button type="button" class="bouton principal" [disabled]="enCours()" (click)="ouvrir(q, 'valider')" i18n="@@equipe.quartiers.valider"
                        >Valider</button
                      >
                      <button type="button" class="bouton" [disabled]="enCours()" (click)="ouvrir(q, 'rattacher')" i18n="@@equipe.quartiers.rattacher"
                        >Rattacher à…</button
                      >
                      <button type="button" class="bouton danger" [disabled]="enCours()" (click)="demanderRefus(q)" i18n="@@equipe.quartiers.refuser"
                        >Refuser</button
                      >
                    </div>
                  }
                </li>
              }
            </ul>
          </section>
        } @empty {
          <p class="vide" i18n="@@equipe.quartiers.aucun">Aucun quartier proposé.</p>
        }
      } @else if (liste.status() === 'error') {
        <div class="alerte" role="alert">
          <p i18n="@@equipe.quartiers.erreur">La liste des quartiers proposés n'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p>
          <button type="button" class="bouton" (click)="liste.reload()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      } @else {
        <p class="etat" aria-live="polite" i18n="@@equipe.chargement">Chargement…</p>
      }
    </section>

    <bn-feuille #feuille titre="Refuser" i18n-titre="@@equipe.quartiers.refuser" (fermee)="aRefuser.set(null)">
      @if (aRefuser(); as q) {
        <bn-confirmer
          question="Refuser ce quartier&nbsp;? Ses annonces garderont ce nom."
          i18n-question="@@equipe.quartiers.question"
          bouton="Refuser"
          i18n-bouton="@@equipe.quartiers.refuser"
          [enCours]="enCours()"
          (confirmer)="refuser(q)"
          (annuler)="fermerFeuille()"
        />
      }
    </bn-feuille>
  `,
  styles: `
    .ville + .ville {
      margin-top: 22px;
    }
    h2 {
      margin: 0 0 10px;
      font-size: 18px;
    }
    .tete {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 10px;
      margin: 0;
      overflow-wrap: anywhere;
    }
    .proposition form,
    .proposition .boutons {
      max-width: 460px;
    }
  `,
})
export class QuartiersProposes {
  private readonly api = inject(EquipeApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly comptes = inject(ComptesEquipe);
  private readonly messages = inject(MessagesService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly injector = inject(Injector);
  private readonly feuille = viewChild.required<Feuille>('feuille');

  protected readonly liste = rxResource({ stream: () => this.api.quartiersProposes().pipe(map((r) => r.data)) });
  /** Les propositions traitées ici : leur ligne part sans recharger la file. */
  private readonly traitees = signal<ReadonlySet<number>>(new Set());

  /** Par ville, dans l'ordre de l'API (nom de ville, puis la plus ancienne proposition d'abord). */
  protected readonly groupes = computed(() => {
    const groupes: { slug: string; nom: string; propositions: QuartierPropose[] }[] = [];
    for (const q of this.liste.hasValue() ? this.liste.value() : []) {
      if (this.traitees().has(q.id)) {
        continue;
      }
      let g = groupes.find((x) => x.slug === q.ville.slug);
      if (g === undefined) {
        g = { slug: q.ville.slug, nom: q.ville.name, propositions: [] };
        groupes.push(g);
      }
      g.propositions.push(q);
    }
    return groupes;
  });

  protected readonly ouverte = signal<Ouverte | null>(null);
  protected readonly nom = signal('');
  protected readonly cible = signal<string | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly enCours = signal(false);
  protected readonly aRefuser = signal<QuartierPropose | null>(null);

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@equipe.quartiers.titre:Quartiers proposés`, chemin: '/equipe/quartiers', indexer: false });
  }

  protected date(iso: string): string {
    return dateLongue(iso, this.locale);
  }

  protected valeur(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  /** Les quartiers de la liste de la ville de la proposition ouverte : on ne rattache qu'à un quartier de la même ville. */
  protected readonly cibles = computed<EntreeListe[]>(() => {
    const o = this.ouverte();
    return o?.action === 'rattacher' ? this.referentiel.quartiersDe(o.ville)().map((x) => ({ slug: x.slug, nom: x.name })) : [];
  });

  protected ouvrir(q: QuartierPropose, action: Ouverte['action']): void {
    this.ouverte.set({ id: q.id, action, ville: q.ville.slug });
    this.nom.set(q.name);
    this.cible.set(null);
    this.erreur.set(null);
    // Le champ ouvert reçoit le focus : il remplace le bouton qui vient d'être pressé.
    const id = action === 'valider' ? `nom-${q.id}` : `cible-${q.id}`;
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  protected fermer(): void {
    this.ouverte.set(null);
    this.erreur.set(null);
  }

  protected valider(e: Event, q: QuartierPropose): void {
    e.preventDefault();
    if (this.enCours()) {
      return;
    }
    const nom = nomDeQuartier(this.nom());
    const faute = erreurNomQuartier(nom);
    if (faute !== null) {
      this.erreur.set(faute.message);
      return;
    }
    const ville = q.ville.name;
    this.agir(q, this.api.validerQuartier(q.id, nom), 'name', $localize`:@@equipe.quartiers.valide:${nom}:nom: est ajouté à la liste de ${ville}:ville:.`);
  }

  protected rattacher(e: Event, q: QuartierPropose): void {
    e.preventDefault();
    if (this.enCours()) {
      return;
    }
    const slug = this.cible();
    if (slug === null) {
      this.erreur.set($localize`:@@equipe.quartiers.cibleRequise:Choisissez un quartier de la liste.`);
      return;
    }
    const nom = q.name;
    const cible = this.cibles().find((x) => x.slug === slug)?.nom ?? slug;
    this.agir(q, this.api.rattacherQuartier(q.id, slug), 'quartier', $localize`:@@equipe.quartiers.rattache:${nom}:nom: est rattaché à ${cible}:cible:.`);
  }

  protected demanderRefus(q: QuartierPropose): void {
    this.fermer();
    this.aRefuser.set(q);
    this.feuille().ouvrir();
  }

  protected fermerFeuille(): void {
    this.feuille().fermer();
  }

  protected refuser(q: QuartierPropose): void {
    if (this.enCours()) {
      return;
    }
    const nom = q.name;
    this.agir(q, this.api.refuserQuartier(q.id), null, $localize`:@@equipe.quartiers.refuse:${nom}:nom: est refusé.`);
  }

  /** Envoie l'action ; réussie, la ligne part et le message le dit. Une 422 va sous le champ, une 409 retire la ligne. */
  private agir(q: QuartierPropose, action: Observable<void>, champ: 'name' | 'quartier' | null, reussite: string): void {
    this.enCours.set(true);
    action.subscribe({
      next: () => {
        this.enCours.set(false);
        this.retirer(q);
        this.messages.afficher(reussite);
      },
      error: (err: unknown) => {
        this.enCours.set(false);
        const erreur = erreurDepuis(err);
        if (sessionPerdue(erreur, this.session, this.router)) {
          return;
        }
        if (erreur.statut === 409) {
          // Un autre membre de l'équipe l'a traitée entre-temps.
          this.retirer(q);
          this.messages.afficher($localize`:@@equipe.quartiers.dejaTraite:Ce quartier a déjà été traité.`);
          return;
        }
        if (erreur.statut === 422 && champ !== null) {
          this.erreur.set(erreur.champs[champ]?.[0] ?? erreur.message);
          return;
        }
        if (champ === null) {
          this.fermerFeuille();
        }
        this.messages.afficher(estIndisponible(erreur) ? MESSAGES_EQUIPE.coupure() : MESSAGES_EQUIPE.actionImpossible(), 'erreur');
      },
    });
  }

  private retirer(q: QuartierPropose): void {
    this.traitees.update((s) => new Set([...s, q.id]));
    this.ouverte.set(null);
    this.erreur.set(null);
    if (this.aRefuser()?.id === q.id) {
      this.fermerFeuille();
    }
    this.comptes.recharger();
  }
}
