import { booleanAttribute, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, finalize, map, of } from 'rxjs';
import { RechercheApi } from '../../api/recherche.api';
import { VoixService } from '../../commun/voix.service';
import { paramsDepuisRecherche, paramsVille, rechercheDepuisComprehension, rechercheDepuisParams } from '../../regles/filtres-url';
import { Icone } from '../../ui/icone/icone';
import { VilleChoisie } from '../../commun/ville-choisie.service';

const TEXTE_MAX = 200;

/**
 * La recherche en une phrase : l'API comprend la phrase, puis la page des résultats s'ouvre avec les filtres compris.
 * Le micro n'apparaît que dans un navigateur qui sait dicter ; la dictée remplit le champ sans lancer la recherche.
 */
@Component({
  selector: 'bn-champ-recherche',
  imports: [Icone],
  host: { '[class.compact]': 'compact()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form role="search" class="boite" [attr.aria-busy]="enCours()" (submit)="envoyer($event)">
      <label class="saisie">
        <span class="visuellement-cache" i18n="@@champ.libelle">Décrivez le logement que vous cherchez</span>
        <input
          #champ
          type="search"
          name="q"
          enterkeyhint="search"
          autocomplete="off"
          maxlength="200"
          [placeholder]="exemple"
          [value]="texte()"
          (input)="texte.set(champ.value)"
        />
        <!-- Le texte d'exemple tient sur deux lignes au téléphone, ce que le placeholder d'un champ d'une ligne ne sait pas faire. -->
        <span class="exemple" aria-hidden="true">{{ exemple }}</span>
      </label>
      <div class="actions">
        @if (voix.disponible()) {
          <button
            type="button"
            class="micro"
            aria-label="Dicter la recherche"
            i18n-aria-label="@@champ.dicter"
            [attr.aria-pressed]="ecoute()"
            (click)="basculerDictee()"
          >
            <bn-icone nom="i-mic" />
            <span class="micro-texte" i18n="@@champ.dicterCourt">Dicter</span>
          </button>
        }
        <button type="submit" class="chercher" [disabled]="enCours()">
          @if (enCours()) {
            <ng-container i18n="@@champ.enCours">Recherche…</ng-container>
          } @else {
            <ng-container i18n="@@champ.chercher">Chercher</ng-container>
          }
        </button>
      </div>
    </form>
    @if (exemples()) {
      <div class="exemples">
        <span class="essayez" i18n="@@champ.essayez">Essayez&nbsp;:</span>
        @for (ex of listeExemples; track ex) {
          <button type="button" class="ex" (click)="essayer(ex)">{{ ex }}</button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .boite {
      background: #fff;
      border: 2px solid var(--green);
      border-radius: 20px;
      padding: 12px 10px 10px 15px;
      box-shadow: 0 10px 24px -18px rgba(23, 114, 69, 0.7);
      /* Aligné à gauche même dans un bloc centré, comme l'accueil sur ordinateur. */
      text-align: start;
    }
    .boite:has(input:focus-visible) {
      outline: 3px solid var(--green);
      outline-offset: 2px;
    }
    .saisie {
      position: relative;
      display: block;
      padding-right: 4px;
      font-size: 15.5px;
      line-height: 1.38;
      cursor: text;
    }
    input {
      position: absolute;
      top: 0;
      left: 0;
      width: calc(100% - 4px);
      height: 1.38em;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--ink);
      line-height: inherit;
      appearance: none;
    }
    input:focus-visible {
      outline: none;
    }
    input::placeholder {
      color: transparent;
    }
    input::-webkit-search-decoration {
      appearance: none;
    }
    .exemple {
      display: -webkit-box;
      min-height: 2lh;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
      color: var(--slate);
      pointer-events: none;
    }
    input:not(:placeholder-shown) + .exemple {
      visibility: hidden;
    }
    .actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 10px;
    }
    .micro {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px 7px 10px;
      border: 0;
      border-radius: var(--r-pilule);
      background: var(--green-soft);
      color: var(--green);
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .micro bn-icone {
      font-size: 16px;
    }
    .micro[aria-pressed='true'] {
      background: var(--green);
      color: #fff;
    }
    /* Pendant la dictée, une onde autour du micro. */
    .micro[aria-pressed='true']::after {
      content: '';
      position: absolute;
      inset: -4px;
      border: 2px solid var(--green);
      border-radius: inherit;
      animation: onde 1.4s ease-out infinite;
    }
    @keyframes onde {
      from {
        opacity: 0.8;
        transform: scale(1);
      }
      to {
        opacity: 0;
        transform: scale(1.18);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .micro[aria-pressed='true']::after {
        animation: none;
        opacity: 0.5;
      }
    }
    .chercher {
      margin-left: auto;
      padding: 8px 14px;
      border: 0;
      border-radius: 12px;
      background: var(--green);
      color: #fff;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .chercher:disabled {
      opacity: 0.75;
      cursor: progress;
    }
    /* Les exemples, comme sur la maquette de l'accueil, à partir de l'ordinateur. */
    .exemples {
      display: none;
    }
    @media (forced-colors: active) {
      input::placeholder {
        color: GrayText;
      }
      .exemple {
        visibility: hidden;
      }
    }
    /* Compact, au téléphone : le champ, le micro et « Chercher » sur une ligne, comme le haut des résultats sur la maquette. */
    @media (max-width: 899.98px) {
      :host(.compact) .boite {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 5px 5px 14px;
        border-width: 1.5px;
        border-radius: 16px;
        box-shadow: none;
      }
      :host(.compact) .saisie {
        flex: 1;
        min-width: 0;
        font-size: 15px;
      }
      :host(.compact) .exemple {
        display: block;
        min-height: 0;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      :host(.compact) .actions {
        gap: 6px;
        margin-top: 0;
      }
      :host(.compact) .micro {
        justify-content: center;
        width: 38px;
        height: 38px;
        padding: 0;
        border-radius: 50%;
      }
      :host(.compact) .micro-texte {
        display: none;
      }
      :host(.compact) .chercher {
        padding: 10px 12px;
      }
    }
    @media (min-width: 900px) {
      .boite {
        display: flex;
        align-items: center;
        gap: 12px;
        border-radius: 22px;
        padding: 12px 12px 12px 24px;
        box-shadow: 0 14px 34px -22px rgba(23, 114, 69, 0.6);
      }
      .saisie {
        flex: 1;
        min-width: 0;
        font-size: 19px;
      }
      .exemple {
        display: block;
        min-height: 0;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .actions {
        gap: 12px;
        margin-top: 0;
      }
      .micro {
        justify-content: center;
        width: 48px;
        height: 48px;
        padding: 0;
        border-radius: 50%;
      }
      .micro bn-icone {
        font-size: 22px;
      }
      .micro-texte {
        display: none;
      }
      .chercher {
        padding: 13px 22px;
        border-radius: 14px;
        font-size: 16px;
      }
      .exemples {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-top: 16px;
      }
      .essayez {
        margin-right: 2px;
        color: var(--slate);
        font-size: 14px;
      }
      .ex {
        padding: 8px 13px;
        border: 1px dashed #afc2b4;
        border-radius: 12px;
        background: #fff;
        font-size: 14px;
        cursor: pointer;
      }
      .ex:hover {
        border-color: var(--green);
        color: var(--green-deep);
      }
    }
  `,
})
export class ChampRecherche {
  /** La phrase déjà cherchée (q de l'adresse), sur la page des résultats. */
  readonly phrase = input('');
  /** Les deux phrases d'exemple sous le champ, sur l'accueil. */
  readonly exemples = input(false, { transform: booleanAttribute });
  /** Sur une seule ligne au téléphone, micro sans texte : le haut de la page des résultats. */
  readonly compact = input(false, { transform: booleanAttribute });

  protected readonly voix = inject(VoixService);
  private readonly api = inject(RechercheApi);
  private readonly villeChoisie = inject(VilleChoisie);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly champ = viewChild.required<ElementRef<HTMLInputElement>>('champ');

  protected readonly texte = linkedSignal(() => this.phrase());
  protected readonly enCours = signal(false);
  protected readonly ecoute = signal(false);

  protected readonly exemple = $localize`:@@champ.exemple:Ex.\u00a0: chambre moderne à Melen, moins de 40\u202f000 par mois`;
  protected readonly listeExemples = [
    $localize`:@@champ.exemple1:Studio meublé à Bastos pour le week-end`,
    $localize`:@@champ.exemple2:Appartement à Odza avec forage`,
  ];

  /** Place le focus dans le champ, sans faire défiler : la page qui appelle s'en charge. */
  focaliser(): void {
    this.champ().nativeElement.focus({ preventScroll: true });
  }

  protected envoyer(e: Event): void {
    e.preventDefault();
    this.chercher(this.texte());
  }

  protected essayer(exemple: string): void {
    this.texte.set(exemple);
    this.chercher(exemple);
  }

  protected basculerDictee(): void {
    if (this.ecoute()) {
      this.voix.arreter();
      return;
    }
    this.ecoute.set(true);
    this.voix
      .ecouter()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (t) => this.texte.set(t),
        error: () => this.ecoute.set(false),
        complete: () => this.ecoute.set(false),
      });
  }

  private chercher(brute: string): void {
    if (this.enCours()) {
      return;
    }
    const phrase = Array.from(brute.trim()).slice(0, TEXTE_MAX).join('').trim();
    const ville = this.villeChoisie.slug();
    if (phrase === '') {
      void this.router.navigate(['/recherche'], { queryParams: { ...paramsVille(ville), periode: 'mois' } });
      return;
    }
    if (this.ecoute()) {
      this.voix.arreter();
    }
    this.enCours.set(true);
    this.api
      .comprendre(phrase, ville)
      .pipe(
        map((c) => rechercheDepuisComprehension(c, phrase)),
        // Sans réponse de l'API, la recherche part quand même : la phrase entière comme texte non compris.
        catchError(() => of(rechercheDepuisParams({ ...paramsVille(ville), q: phrase, periode: 'mois', nc: phrase }))),
        finalize(() => this.enCours.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((r) => void this.router.navigate(['/recherche'], { queryParams: paramsDepuisRecherche(r) }));
  }
}
