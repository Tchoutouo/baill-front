import { ChangeDetectionStrategy, Component, computed, inject, input, output, viewChild } from '@angular/core';
import { Ville } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { ordreAlphabetique } from '../../regles/quartiers';
import { Feuille } from '../feuille/feuille';
import { Icone } from '../icone/icone';

interface Pays {
  code: string;
  nom: string;
  villes: Ville[];
}

/**
 * Le sélecteur de ville : un bouton qui dit la ville et ouvre une feuille où choisir parmi les villes ouvertes, avec
 * leur nombre d'annonces (zéro compris). Quand les villes viennent de plusieurs pays, la feuille les groupe par pays.
 * Rien ne s'affiche tant que la liste des villes n'est pas venue.
 */
@Component({
  selector: 'bn-choix-ville',
  imports: [Feuille, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (nom(); as nom) {
      <button type="button" class="ville" [attr.aria-label]="libelle()" (click)="feuille.ouvrir()">
        <span>{{ nom }}</span><bn-icone class="chevron" nom="i-back" />
      </button>
    }
    <bn-feuille #feuille titre="Choisir une ville" i18n-titre="@@choixVille.titre">
      @for (p of pays(); track p.code) {
        <section>
          @if (avecPays()) {
            <h3>{{ p.nom }}</h3>
          }
          <ul>
            @for (v of p.villes; track v.slug) {
              <li>
                <button type="button" [attr.aria-current]="v.slug === ville() ? 'true' : null" (click)="choisir(v.slug)">
                  <span class="nom">{{ v.name }}</span>&ngsp;<span class="nb-annonces" i18n="@@choixVille.annonces"
                    >{v.listings, plural, =0 {Aucune annonce} =1 {1 annonce} other {{{ v.listings }} annonces}}</span
                  >
                  @if (v.slug === ville()) {
                    <bn-icone class="coche" nom="i-check" />
                  }
                </button>
              </li>
            }
          </ul>
        </section>
      }
    </bn-feuille>
  `,
  styles: `
    :host {
      display: block;
    }
    .ville {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 0 14px 0 16px;
      border: 1px solid var(--line);
      border-radius: var(--r-pilule);
      background: #fff;
      color: var(--ink);
      font: 700 15px/1 var(--f-ui);
      cursor: pointer;
    }
    .ville:hover {
      border-color: var(--green);
    }
    .chevron {
      color: var(--green);
      font-size: 14px;
      transform: rotate(-90deg);
    }
    section + section {
      border-top: 1px solid var(--line);
    }
    h3 {
      margin: 0;
      padding: 16px 20px 4px;
      color: var(--slate);
      font: 700 14px/1.3 var(--f-ui);
    }
    ul {
      margin: 0;
      padding: 6px 0;
      list-style: none;
    }
    li button {
      display: flex;
      align-items: baseline;
      gap: 10px;
      width: 100%;
      min-height: 52px;
      padding: 12px 20px;
      border: 0;
      background: transparent;
      color: var(--ink);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    li button:hover {
      background: var(--bg);
    }
    li button:focus-visible {
      outline: 3px solid var(--green);
      outline-offset: -3px;
    }
    .nom {
      font-size: 16px;
      font-weight: 700;
    }
    [aria-current='true'] .nom {
      color: var(--green-deep);
    }
    .nb-annonces {
      color: var(--slate);
      font-size: 14px;
    }
    .coche {
      align-self: center;
      margin-left: auto;
      color: var(--green);
      font-size: 18px;
    }
  `,
})
export class ChoixVille {
  private readonly referentiel = inject(ReferentielService);

  /** Le slug de la ville en cours. */
  readonly ville = input.required<string>();
  /** Le slug de la ville touchée dans la feuille. */
  readonly choisie = output<string>();

  private readonly feuille = viewChild.required(Feuille);

  protected readonly nom = computed(() => this.referentiel.villes().find((v) => v.slug === this.ville())?.name ?? null);
  protected readonly libelle = computed(() => {
    const nom = this.nom() ?? '';
    return $localize`:@@choixVille.changer:Changer de ville, actuellement ${nom}:nom:`;
  });

  /** Les villes par nom, groupées par pays (les pays par nom). */
  protected readonly pays = computed<Pays[]>(() => {
    const groupes = new Map<string, Pays>();
    for (const v of [...this.referentiel.villes()].sort((a, b) => ordreAlphabetique(a.name, b.name))) {
      let p = groupes.get(v.country.code);
      if (p === undefined) {
        p = { code: v.country.code, nom: v.country.name, villes: [] };
        groupes.set(v.country.code, p);
      }
      p.villes.push(v);
    }
    return [...groupes.values()].sort((a, b) => ordreAlphabetique(a.nom, b.nom));
  });
  protected readonly avecPays = computed(() => this.pays().length > 1);

  protected choisir(slug: string): void {
    this.choisie.emit(slug);
    this.feuille().fermer();
  }
}
