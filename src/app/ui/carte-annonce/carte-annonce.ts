import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Carte, Periode } from '../../api/modeles';
import { FavorisService } from '../../commun/favoris.service';
import { Icone } from '../icone/icone';
import { Photo } from '../photo/photo';
import { PrixPipe } from '../prix.pipe';

/**
 * Une annonce dans une rangée ou une liste : photo, titre, quartier, Propriétaire ou Agent, prix.
 * Le cœur des favoris est un bouton posé sur la photo, hors du lien.
 */
@Component({
  selector: 'bn-carte-annonce',
  imports: [RouterLink, Photo, Icone, PrixPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let a = annonce();
    <a class="lien" [routerLink]="['/annonce', a.reference, a.slug]" [queryParams]="parametres()">
      <bn-photo [photo]="a.photo" alt="" [sizes]="sizes()" [prioritaire]="prioritaire()" />
      <h3 class="k-title">{{ a.title }}</h3>
      <div class="k-meta">
        {{ lieu() }}
        @if (a.publisher === 'agent') {
          <span class="who agent" i18n="@@carte.agent">Agent</span>
        } @else {
          <span class="who" i18n="@@carte.proprietaire">Propriétaire</span>
        }
      </div>
      @if (mode() === 'mois') {
        @if (a.price_month !== null) {
          <div class="k-price" i18n="@@carte.prixMois"><b>{{ a.price_month | bnPrix }}</b> par mois</div>
        }
        @if (a.entry_total !== null) {
          <div class="k-entry" i18n="@@carte.entree">{{ a.entry_total | bnPrix }} à l'entrée</div>
        }
        @if (a.publisher === 'agent' && a.commission) {
          <div class="k-note" i18n="@@carte.commission">dont {{ a.commission | bnPrix }} de commission d'agent</div>
        }
      } @else {
        @if (a.price_night !== null) {
          <div class="k-price" i18n="@@carte.prixNuit"><b>{{ a.price_night | bnPrix }}</b> par nuit</div>
        }
        @if (a.stay; as sejour) {
          <div class="k-entry" i18n="@@carte.sejour">{{ sejour.total | bnPrix }} pour {sejour.nights, plural, =1 {1 nuit} other {{{ sejour.nights }} nuits}}</div>
        }
      }
    </a>
    <button
      type="button"
      class="fav"
      [attr.aria-pressed]="favori()"
      [attr.aria-label]="libelleFavori()"
      (click)="favoris.basculer(a.reference)"
    >
      <bn-icone nom="i-heart" />
    </button>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
    }
    .lien {
      display: block;
      color: inherit;
      text-decoration: none;
      border-radius: 14px;
    }
    bn-photo {
      aspect-ratio: var(--carte-photo-ratio, 4 / 3);
      border-radius: 14px;
    }
    .k-title {
      font-family: var(--f-ui);
      font-size: 16px;
      font-weight: 700;
      line-height: 1.3;
      margin: 10px 0 2px;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
    }
    .k-meta {
      font-size: 14px;
      color: var(--slate);
    }
    .who {
      display: inline-block;
      margin-left: 6px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--green-soft);
      color: var(--green-deep);
      font-size: 11.5px;
      font-weight: 700;
      vertical-align: 1px;
    }
    .who.agent {
      background: #eceeec;
      color: var(--slate);
    }
    .k-price {
      margin-top: 8px;
      font-size: 14.5px;
      color: var(--slate);
    }
    .k-price b {
      font-family: var(--f-display);
      font-size: 18px;
      font-weight: 700;
      color: var(--ink);
    }
    .k-entry {
      margin-top: 2px;
      font-size: 13px;
      font-weight: 600;
      color: var(--green-deep);
    }
    .k-note {
      margin-top: 1px;
      font-size: 12.5px;
      color: var(--slate);
    }
    .fav {
      position: absolute;
      top: 10px;
      right: 10px;
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.92);
      color: var(--ink);
      font-size: 17px;
      cursor: pointer;
    }
    /* Une zone de 44 px pour le doigt, sans agrandir le rond. */
    .fav::before {
      content: '';
      position: absolute;
      inset: -6px;
    }
    .fav[aria-pressed='true'] {
      color: var(--red);
    }
    .fav[aria-pressed='true'] bn-icone {
      --icone-remplissage: currentColor;
    }
    @media (max-width: 899.98px) {
      bn-photo {
        aspect-ratio: var(--carte-photo-ratio, 16 / 10);
      }
      .k-title {
        margin-top: 8px;
        font-size: 14.5px;
      }
      .k-meta {
        font-size: 12.5px;
      }
      .k-price {
        margin-top: 4px;
        font-size: 13px;
      }
      .k-price b {
        font-size: 15.5px;
      }
      .k-entry {
        font-size: 12px;
      }
    }
  `,
})
export class CarteAnnonce {
  readonly annonce = input.required<Carte>();
  readonly periode = input.required<Periode>();
  readonly dates = input<{ arrivee: string; depart: string } | null>(null);
  readonly prioritaire = input(false);
  /** Dans une liste qui mélange les villes : « Akwa, Douala » au lieu du quartier seul. */
  readonly avecVille = input(false);
  /** L'attribut sizes de la photo : la largeur de la carte à l'écran. */
  readonly sizes = input('(min-width: 900px) 320px, 100vw');

  protected readonly lieu = computed(() => {
    const a = this.annonce();
    return this.avecVille() ? `${a.quartier.name}, ${a.ville.name}` : a.quartier.name;
  });

  protected readonly favoris = inject(FavorisService);
  protected readonly favori = computed(() => this.favoris.estFavori(this.annonce().reference));
  /** Le même libellé dans les deux états : aria-pressed dit si l'annonce est en favori. */
  protected readonly libelleFavori = computed(() => $localize`:@@carte.favori:Favori\u00a0: ${this.annonce().title}:titre:`);

  /** Le prix montré : celui de la période demandée, ou l'autre si l'annonce n'a pas celui-là. */
  protected readonly mode = computed<Periode>(() => {
    const a = this.annonce();
    if (this.periode() === 'mois') {
      return a.price_month !== null ? 'mois' : 'nuit';
    }
    return a.price_night !== null ? 'nuit' : 'mois';
  });

  protected readonly parametres = computed(() => {
    const a = this.annonce();
    const parametres: Record<string, string> = {};
    if (a.price_month !== null && a.price_night !== null) {
      parametres['periode'] = this.mode();
    }
    const dates = this.dates();
    if (dates) {
      parametres['arrivee'] = dates.arrivee;
      parametres['depart'] = dates.depart;
    }
    return parametres;
  });
}
