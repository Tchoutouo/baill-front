import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { PhotoCarte } from '../../api/modeles';
import { Icone } from '../../ui/icone/icone';
import { Photo } from '../../ui/photo/photo';

/**
 * Les photos d'une annonce sur une bande qui défile à l'horizontale, au doigt, aux flèches du clavier, ou par les boutons
 * des grands écrans. Le compteur « 2 / 6 » suit la photo affichée.
 */
@Component({
  selector: 'bn-galerie',
  imports: [Photo, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let n = photos().length;
    <div
      #bande
      class="bande"
      role="region"
      aria-label="Photos de l'annonce"
      i18n-aria-label="@@galerie.photos"
      [attr.tabindex]="n > 1 ? 0 : null"
      (scroll)="suivre()"
      (keydown)="clavier($event)"
    >
      @for (p of photos(); track $index) {
        <bn-photo [photo]="p" [alt]="alt($index + 1, n)" [sizes]="tailles" [prioritaire]="$index === 0" />
      } @empty {
        <bn-photo [photo]="null" alt="" />
      }
    </div>
    @if (n > 1) {
      <p class="compteur">{{ courante() + 1 }} / {{ n }}</p>
      <button
        type="button"
        class="precedente"
        aria-label="Photo précédente"
        i18n-aria-label="@@galerie.precedente"
        [attr.aria-disabled]="courante() === 0"
        (click)="aller(courante() - 1)"
      >
        <bn-icone nom="i-back" />
      </button>
      <button
        type="button"
        class="suivante"
        aria-label="Photo suivante"
        i18n-aria-label="@@galerie.suivante"
        [attr.aria-disabled]="courante() === n - 1"
        (click)="aller(courante() + 1)"
      >
        <bn-icone nom="i-back" />
      </button>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
    }
    .bande {
      position: relative;
      display: flex;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
    }
    .bande::-webkit-scrollbar {
      display: none;
    }
    .bande:focus-visible {
      outline-offset: -3px;
    }
    .bande > bn-photo {
      flex: 0 0 100%;
      aspect-ratio: 16 / 10;
      scroll-snap-align: start;
    }
    .compteur {
      position: absolute;
      right: 12px;
      bottom: 12px;
      margin: 0;
      padding: 4px 9px;
      border-radius: var(--r-pilule);
      background: rgba(20, 42, 30, 0.72);
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      pointer-events: none;
    }
    .precedente,
    .suivante {
      display: none;
    }
    @media (min-width: 900px) {
      .bande {
        gap: 8px;
        height: 400px;
      }
      /* La photo suivante dépasse : on voit qu'il y en a d'autres. */
      .bande > bn-photo {
        flex-basis: calc((100% - 8px) * 2 / 3);
        aspect-ratio: auto;
        height: 100%;
        border-radius: 18px;
      }
      .bande > bn-photo:only-child {
        flex-basis: 100%;
      }
      .precedente,
      .suivante {
        position: absolute;
        top: 50%;
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.94);
        color: var(--ink);
        font-size: 18px;
        box-shadow: 0 6px 16px -10px rgba(20, 42, 30, 0.6);
        transform: translateY(-50%);
        cursor: pointer;
      }
      .precedente {
        left: 14px;
      }
      .suivante {
        right: 14px;
      }
      .suivante bn-icone {
        transform: scaleX(-1);
      }
      [aria-disabled='true'] {
        opacity: 0.45;
        cursor: default;
      }
    }
  `,
})
export class Galerie {
  readonly photos = input.required<PhotoCarte[]>();
  readonly titre = input.required<string>();

  private readonly document = inject(DOCUMENT);
  private readonly bande = viewChild.required<ElementRef<HTMLElement>>('bande');

  /** La photo affichée, à partir de 0. */
  protected readonly courante = signal(0);
  /**
   * La photo visée par un bouton ou une flèche : pendant le défilement animé, les positions intermédiaires ne changent
   * pas le compteur (il reculerait d'une photo avant d'avancer). Oubliée au bout d'une seconde si le doigt s'en mêle.
   */
  private cible: number | null = null;
  private oubli: ReturnType<typeof setTimeout> | undefined;
  /** Une photo prend la largeur de l'écran sur téléphone ; sur ordinateur, à peu près 60 % de la page. */
  protected readonly tailles = '(min-width: 900px) 60vw, 100vw';

  protected alt(i: number, n: number): string {
    return $localize`:@@galerie.alt:${this.titre()}:titre:, photo ${i}:numero: sur ${n}:total:`;
  }

  protected aller(i: number): void {
    const n = this.photos().length;
    const cible = Math.min(Math.max(i, 0), n - 1);
    if (n < 2 || cible === this.courante()) {
      return;
    }
    this.courante.set(cible);
    this.cible = cible;
    clearTimeout(this.oubli);
    this.oubli = setTimeout(() => (this.cible = null), 1000);
    const bande = this.bande().nativeElement;
    const photo = bande.children[cible] as HTMLElement | undefined;
    const sansMouvement = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    bande.scrollTo?.({ left: photo?.offsetLeft ?? 0, behavior: sansMouvement ? 'auto' : 'smooth' });
  }

  /** Au doigt : la photo la plus proche du bord gauche ; tout au bout de la bande, la dernière. */
  protected suivre(): void {
    const bande = this.bande().nativeElement;
    if (bande.clientWidth === 0) {
      return;
    }
    const photos = [...bande.children] as HTMLElement[];
    let proche = 0;
    photos.forEach((p, i) => {
      if (Math.abs(p.offsetLeft - bande.scrollLeft) < Math.abs(photos[proche].offsetLeft - bande.scrollLeft)) {
        proche = i;
      }
    });
    const auBout = bande.scrollLeft + bande.clientWidth >= bande.scrollWidth - 2;
    const i = auBout ? photos.length - 1 : proche;
    if (this.cible !== null) {
      if (i === this.cible) {
        this.cible = null;
      }
      return;
    }
    this.courante.set(i);
  }

  protected clavier(e: KeyboardEvent): void {
    const pas = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (pas !== 0 && this.photos().length > 1) {
      e.preventDefault();
      this.aller(this.courante() + pas);
    }
  }
}
