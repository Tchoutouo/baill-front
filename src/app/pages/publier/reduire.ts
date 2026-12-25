import { InjectionToken } from '@angular/core';
import { dimensionsCibles } from '../../regles/images';

const QUALITE_JPEG = 0.85;

/** Une photo que le navigateur ne peut pas préparer : illisible (`format`) ou trop petite (`petite`). */
export class ErreurPhoto extends Error {
  constructor(readonly raison: 'format' | 'petite') {
    super(raison === 'format' ? 'Photo illisible par ce navigateur.' : 'Photo de moins de 400 px de large.');
    this.name = 'ErreurPhoto';
  }
}

async function decoder(fichier: File): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== 'function') {
    throw new ErreurPhoto('format');
  }
  try {
    return await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  } catch (e) {
    // Les navigateurs d'avant « from-image » refusent l'option : sans elle, l'orientation d'origine s'applique déjà.
    if (e instanceof TypeError) {
      try {
        return await createImageBitmap(fichier);
      } catch {
        throw new ErreurPhoto('format');
      }
    }
    throw new ErreurPhoto('format');
  }
}

type Contexte = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function dessiner(contexte: Contexte | null, image: ImageBitmap, largeur: number, hauteur: number): void {
  if (contexte === null) {
    throw new ErreurPhoto('format');
  }
  // Fond blanc : les zones transparentes d'un PNG deviendraient noires en JPEG.
  contexte.fillStyle = '#fff';
  contexte.fillRect(0, 0, largeur, hauteur);
  contexte.drawImage(image, 0, 0, largeur, hauteur);
}

async function encoder(image: ImageBitmap, largeur: number, hauteur: number): Promise<Blob> {
  if (typeof OffscreenCanvas === 'function') {
    const toile = new OffscreenCanvas(largeur, hauteur);
    dessiner(toile.getContext('2d'), image, largeur, hauteur);
    return toile.convertToBlob({ type: 'image/jpeg', quality: QUALITE_JPEG });
  }
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  dessiner(toile.getContext('2d'), image, largeur, hauteur);
  return new Promise<Blob>((resoudre, rejeter) =>
    toile.toBlob((blob) => (blob ? resoudre(blob) : rejeter(new ErreurPhoto('format'))), 'image/jpeg', QUALITE_JPEG),
  );
}

/**
 * Réduit une photo sur le téléphone avant l'envoi : 1600 px de large au plus, JPEG de qualité 0,85.
 * Le nouvel encodage ne garde aucune métadonnée EXIF, position GPS comprise.
 * Lève ErreurPhoto('format') si le navigateur ne lit pas l'image (un HEIC, par exemple), ErreurPhoto('petite') sous 400 px.
 */
export async function reduirePhoto(fichier: File): Promise<Blob> {
  const image = await decoder(fichier);
  try {
    const cible = dimensionsCibles(image.width, image.height);
    if (cible === null) {
      throw new ErreurPhoto('petite');
    }
    return await encoder(image, cible.largeur, cible.hauteur);
  } catch (e) {
    throw e instanceof ErreurPhoto ? e : new ErreurPhoto('format');
  } finally {
    image.close();
  }
}

/** La réduction des photos ; remplacée dans les tests. */
export const REDUIRE_PHOTO = new InjectionToken<(f: File) => Promise<Blob>>('REDUIRE_PHOTO', {
  providedIn: 'root',
  factory: () => reduirePhoto,
});
