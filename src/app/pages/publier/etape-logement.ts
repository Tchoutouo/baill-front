import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { Publieur, TypeLogement } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { Location, ModeleAnnonce, nomDeQuartier } from '../../regles/annonce-form';
import { nomType } from '../../regles/etiquettes';
import { cleQuartier } from '../../regles/villes';
import { Choix, messageDe, Option } from './choix';
import { AVerifier } from './a-verifier';
import { ChampNom } from './champ-nom';
import { ChoixListe, EntreeListe } from './choix-liste';
import { SuiviLecture } from './suivi-lecture';

/**
 * Étape 1 : qui publie, meublé ou non (et alors comment il se loue), le type, la ville, le quartier (de la liste de la
 * ville, ou tapé quand il n'y est pas) et un repère.
 */
@Component({
  selector: 'bn-etape-logement',
  imports: [FormField, Choix, ChoixListe, ChampNom, AVerifier],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = champs();
    <h2 class="ph2" tabindex="-1" i18n="@@publier.etape1">Le logement</h2>

    <fieldset>
      <legend><span i18n="@@publier.vousEtes">Vous êtes</span>@if (suivi?.source('publisher'); as s) {<bn-a-verifier [source]="s" />}</legend>
      <bn-choix [formField]="c.publisher" [options]="publieurs" [decrit]="message(c.publisher) ? 'pub-erreur-publisher' : null" />
      @if (message(c.publisher); as m) {
        <p class="erreur" id="pub-erreur-publisher">{{ m }}</p>
      }
    </fieldset>

    <fieldset>
      <legend><span i18n="@@publier.meuble">Le logement est-il meublé&nbsp;?</span>@if (suivi?.source('furnished'); as s) {<bn-a-verifier [source]="s" />}</legend>
      <bn-choix [formField]="c.furnished" [options]="meuble" [decrit]="message(c.furnished) ? 'pub-erreur-furnished' : null" />
      @if (message(c.furnished); as m) {
        <p class="erreur" id="pub-erreur-furnished">{{ m }}</p>
      }
    </fieldset>

    @if (!c.location().hidden()) {
      <fieldset>
        <legend><span i18n="@@publier.location">Vous le louez</span>@if (suivi?.source('location'); as s) {<bn-a-verifier [source]="s" />}</legend>
        <bn-choix [formField]="c.location" [options]="locations" [decrit]="message(c.location) ? 'pub-erreur-location' : null" />
        @if (message(c.location); as m) {
          <p class="erreur" id="pub-erreur-location">{{ m }}</p>
        }
      </fieldset>
    }

    <fieldset>
      <legend><span i18n="@@publier.type">Type de logement</span>@if (suivi?.source('type'); as s) {<bn-a-verifier [source]="s" />}</legend>
      <bn-choix [formField]="c.type" [options]="types" [decrit]="message(c.type) ? 'pub-erreur-type' : null" />
      @if (message(c.type); as m) {
        <p class="erreur" id="pub-erreur-type">{{ m }}</p>
      }
    </fieldset>

    @if (villeFixe()) {
      <!-- Une annonce envoyée garde sa ville : le quartier change dans la même ville. -->
      <p class="ville-fixe"><span class="titre" i18n="@@publier.ville">Ville</span>&ngsp;<strong>{{ nomVille() }}</strong></p>
    } @else {
      <label for="pub-ville"><span i18n="@@publier.ville">Ville</span>@if (suivi?.source('ville'); as s) {<bn-a-verifier [source]="s" />}</label>
      <bn-choix-liste
        idChamp="pub-ville"
        libelleListe="Villes"
        i18n-libelleListe="@@publier.villes"
        placeholder="Chercher une ville"
        i18n-placeholder="@@publier.chercherVille"
        messageAucun="Aucune ville ne correspond."
        i18n-messageAucun="@@publier.aucuneVille"
        [entrees]="villes()"
        [value]="villeAffichee()"
        (valueChange)="choisirVille($event)"
        (touch)="quitterVille()"
      />
    }

    @if (quartierTape()) {
      <label for="pub-quartier-nom"><span i18n="@@publier.nomQuartier">Nom du quartier</span></label>
      <bn-champ-nom
        #nomQuartier
        idChamp="pub-quartier-nom"
        [formField]="c.quartier_propose"
        [enErreur]="!!message(c.quartier_propose)"
        [decrit]="message(c.quartier_propose) ? 'pub-aide-quartier pub-erreur-quartier_propose' : 'pub-aide-quartier'"
        (quitter)="verifierNom()"
      />
      <p class="aide" id="pub-aide-quartier" i18n="@@publier.nomQuartierAide">L'équipe l'ajoutera à la liste après vérification.</p>
      @if (message(c.quartier_propose); as m) {
        <p class="erreur" id="pub-erreur-quartier_propose">{{ m }}</p>
      }
      @if (quartiers().length > 0) {
        <button type="button" class="lien" (click)="choisirDansLaListe()" i18n="@@publier.choisirDansLaListe">Choisir dans la liste</button>
      }
    } @else {
      <label for="pub-quartier"><span i18n="@@publier.quartier">Quartier</span>@if (suivi?.source('quartier'); as s) {<bn-a-verifier [source]="s" />}</label>
      <bn-choix-liste
        #listeQuartiers
        idChamp="pub-quartier"
        libelleListe="Quartiers"
        i18n-libelleListe="@@publier.quartiers"
        placeholder="Chercher un quartier"
        i18n-placeholder="@@publier.chercherQuartier"
        messageAucun="Aucun quartier ne correspond. Vérifiez l'orthographe."
        i18n-messageAucun="@@publier.aucunQuartier"
        [entrees]="quartiers()"
        [formField]="c.quartier"
        [decrit]="message(c.quartier) ? 'pub-erreur-quartier' : null"
        [libelleAutre]="libelleAutre"
        (autre)="taperQuartier()"
      >
        @if (message(c.quartier); as m) {
          <p class="erreur" id="pub-erreur-quartier">{{ m }}</p>
        }
      </bn-choix-liste>
      <!-- La liste n'est pas venue : c'est la connexion qu'il faut revoir, pas l'orthographe. -->
      @if (panne()) {
        <div class="panne" role="alert">
          <p i18n="@@publier.quartiersPanne">La liste des quartiers n'a pas pu se charger.</p>
          <button type="button" (click)="recharger()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      }
    }
    <!-- Toujours là, pour que les lecteurs d'écran disent le quartier retrouvé dans la liste. -->
    <p class="annonce-quartier" aria-live="polite">{{ annonce() }}</p>

    <label for="pub-repere"><span i18n="@@publier.repere">Repère (facultatif)</span>@if (suivi?.source('landmark'); as s) {<bn-a-verifier [source]="s" />}</label>
    <input
      id="pub-repere"
      type="text"
      placeholder="Ex.&nbsp;: à 5 minutes à pied de Polytechnique"
      i18n-placeholder="@@publier.repereExemple"
      [formField]="c.landmark"
      [attr.aria-invalid]="message(c.landmark) ? true : null"
      [attr.aria-describedby]="message(c.landmark) ? 'pub-erreur-landmark' : null"
    />
    @if (message(c.landmark); as m) {
      <p class="erreur" id="pub-erreur-landmark">{{ m }}</p>
    }
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    .ville-fixe {
      margin: 18px 0 0;
      font-size: 15px;
    }
    .ville-fixe .titre {
      display: block;
      margin-bottom: 6px;
      font-size: 13.5px;
      font-weight: 700;
    }
    .lien {
      min-height: 40px;
      margin: 4px 0 0;
      padding: 0;
      border: 0;
      background: none;
      color: var(--green-deep);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      text-decoration: underline;
      cursor: pointer;
    }
    .panne {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      margin: 8px 0 0;
      color: var(--ink);
      font-size: 14px;
    }
    .panne p {
      margin: 0;
    }
    .panne button {
      min-height: 40px;
      padding: 0 14px;
      border: 1.5px solid var(--ink);
      border-radius: 12px;
      background: #fff;
      color: var(--ink);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .annonce-quartier {
      margin: 6px 0 0;
      color: var(--green-deep);
      font-size: 13.5px;
      font-weight: 600;
    }
    .annonce-quartier:empty {
      margin: 0;
    }
  `,
})
export class EtapeLogement {
  readonly champs = input.required<FieldTree<ModeleAnnonce>>();
  /** Une annonce déjà envoyée : la ville se lit, sans se choisir (conception 5.6). */
  readonly villeFixe = input(false);
  protected readonly message = messageDe;
  /** Absent hors de la page Publier (modification d'une annonce) : pas de marques. */
  protected readonly suivi = inject(SuiviLecture, { optional: true });
  private readonly referentiel = inject(ReferentielService);
  private readonly injector = inject(Injector);
  private readonly listeQuartiers = viewChild<ChoixListe>('listeQuartiers');
  private readonly champNom = viewChild<ChampNom>('nomQuartier');

  private readonly ville = computed(() => this.champs().ville().value());
  protected readonly nomVille = computed(() => this.referentiel.nomVille(this.ville()));
  protected readonly villes = computed<EntreeListe[]>(() => this.referentiel.villes().map((v) => ({ slug: v.slug, nom: v.name })));
  /** La ville du champ : null tant qu'un nom incomplet est tapé ; en quittant le champ, la ville du modèle revient. */
  protected readonly villeAffichee = linkedSignal<string | null>(() => this.ville());

  private readonly listeDeVille = computed(() => this.referentiel.quartiersDe(this.ville())());
  protected readonly quartiers = computed<EntreeListe[]>(() => this.listeDeVille().map((q) => ({ slug: q.slug, nom: q.name })));
  protected readonly panne = computed(() => this.referentiel.erreurQuartiers(this.ville())());
  private readonly charges = computed(() => this.referentiel.quartiersCharges(this.ville())());
  /** Le nom du quartier se tape (`quartier_propose` vaut une chaîne, même vide) au lieu d'être pris dans la liste. */
  protected readonly quartierTape = computed(() => this.champs().quartier_propose().value() !== null);
  protected readonly libelleAutre = $localize`:@@publier.quartierAutre:Mon quartier n'est pas dans la liste`;

  /** Le quartier de la liste retrouvé sous un nom tapé : on le dit tant qu'il reste choisi. */
  private readonly retrouve = signal<{ slug: string; nom: string } | null>(null);
  protected readonly annonce = computed(() => {
    const r = this.retrouve();
    return r !== null && !this.quartierTape() && this.champs().quartier().value() === r.slug
      ? $localize`:@@publier.quartierDansLaListe:${r.nom}:nom: est dans la liste.`
      : '';
  });

  constructor() {
    // Une ville dont la liste est venue vide : le nom du quartier se tape d'emblée, sans liste ni lien.
    effect(() => {
      if (this.charges() && this.listeDeVille().length === 0 && !this.quartierTape()) {
        untracked(() => {
          this.champs().quartier().value.set(null);
          this.champs().quartier_propose().value.set('');
        });
      }
    });
  }

  /** Une autre ville vide le quartier, qui n'en est pas. */
  protected choisirVille(slug: string | null): void {
    this.villeAffichee.set(slug);
    if (slug === null || slug === this.ville()) {
      return;
    }
    const c = this.champs();
    c.ville().value.set(slug);
    c.quartier().value.set(null);
    c.quartier_propose().value.set(null);
    this.retrouve.set(null);
  }

  protected quitterVille(): void {
    if (this.villeAffichee() === null) {
      this.villeAffichee.set(this.ville());
    }
  }

  protected taperQuartier(): void {
    const c = this.champs();
    c.quartier().value.set(null);
    c.quartier_propose().value.set('');
    this.retrouve.set(null);
    afterNextRender(() => this.champNom()?.focus(), { injector: this.injector });
  }

  protected choisirDansLaListe(): void {
    this.champs().quartier_propose().value.set(null);
    afterNextRender(() => this.listeQuartiers()?.focus(), { injector: this.injector });
  }

  /** En quittant le champ : un nom qui est dans la liste (son nom ou une autre écriture) choisit ce quartier. */
  protected verifierNom(): void {
    const nom = nomDeQuartier(this.champs().quartier_propose().value() ?? '');
    if (nom === '') {
      return;
    }
    const cle = cleQuartier(nom);
    const q = this.listeDeVille().find((x) => [x.name, ...x.aliases].some((forme) => cleQuartier(forme) === cle));
    if (q === undefined) {
      return;
    }
    const c = this.champs();
    c.quartier_propose().value.set(null);
    c.quartier().value.set(q.slug);
    this.retrouve.set({ slug: q.slug, nom: q.name });
  }

  protected recharger(): void {
    this.referentiel.rechargerQuartiers(this.ville());
  }

  protected readonly publieurs: readonly Option<Publieur>[] = [
    { valeur: 'proprietaire', libelle: $localize`:@@publier.proprietaire:Le propriétaire` },
    { valeur: 'agent', libelle: $localize`:@@publier.agent:Un agent` },
  ];
  protected readonly meuble: readonly Option<boolean>[] = [
    { valeur: true, libelle: $localize`:@@publier.meubleOui:Oui, meublé` },
    { valeur: false, libelle: $localize`:@@publier.meubleNon:Non` },
  ];
  protected readonly locations: readonly Option<Location>[] = [
    { valeur: 'nuit', libelle: $localize`:@@publier.aLaNuit:À la nuit` },
    { valeur: 'mois', libelle: $localize`:@@publier.auMois:Au mois` },
    { valeur: 'les_deux', libelle: $localize`:@@publier.lesDeux:Les deux` },
  ];
  protected readonly types: readonly Option<TypeLogement>[] = (['chambre', 'studio', 'appartement', 'maison'] as const).map((t) => ({
    valeur: t,
    libelle: nomType(t),
  }));
}
