import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PhotoCarte } from '../../api/modeles';
import { plusPetite, srcset } from '../../regles/images';
import { Icone } from '../icone/icone';

/**
 * Une photo d'annonce qui remplit son cadre ; le parent donne la taille du cadre (aspect-ratio, arrondi).
 * La couleur moyenne de la photo sert de fond pendant le chargement ; sans photo, un appareil photo.
 */
@Component({
  selector: 'bn-photo',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.background-color]': 'image()?.color ?? null',
    '[class.vide]': '!image()',
  },
  // loading et fetchpriority avant src : posés après, le navigateur aurait déjà lancé le chargement.
  template: `
    @if (image(); as p) {
      <img
        [attr.loading]="prioritaire() ? 'eager' : 'lazy'"
        [attr.fetchpriority]="prioritaire() ? 'high' : null"
        decoding="async"
        [attr.width]="p.width"
        [attr.height]="p.height"
        [attr.sizes]="sizes()"
        [attr.srcset]="srcset()"
        [src]="src()"
        [alt]="alt()"
      />
    } @else {
      <bn-icone nom="i-camera" />
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
      background-color: #cfd9d1;
    }
    img {
      position: absolute;
      inset: 0;
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    :host(.vide) {
      display: grid;
      place-items: center;
      background: var(--green-soft);
      color: var(--green-deep);
      font-size: 28px;
    }
  `,
})
export class Photo {
  readonly photo = input.required<PhotoCarte | null>();
  readonly alt = input.required<string>();
  readonly sizes = input('(min-width: 900px) 320px, 100vw');
  readonly prioritaire = input(false);

  /** La photo si elle a au moins une taille. */
  protected readonly image = computed(() => {
    const p = this.photo();
    return p && p.sizes.length > 0 ? p : null;
  });
  protected readonly srcset = computed(() => srcset(this.image()?.sizes ?? []));
  protected readonly src = computed(() => plusPetite(this.image()?.sizes ?? []) ?? '');
}
