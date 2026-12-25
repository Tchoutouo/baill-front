import { TestBed } from '@angular/core/testing';
import { PhotoCarte } from '../../api/modeles';
import { Galerie } from './galerie';

function photo(n: number): PhotoCarte {
  return {
    color: '#8a8a8a',
    width: 1600,
    height: 1200,
    sizes: [
      { w: 400, url: `https://cdn.test/p${n}-400.webp` },
      { w: 1600, url: `https://cdn.test/p${n}-1600.webp` },
    ],
  };
}

async function monter(photos: PhotoCarte[]): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(Galerie);
  fixture.componentRef.setInput('photos', photos);
  fixture.componentRef.setInput('titre', 'Studio meublé lumineux');
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

function bouton(el: HTMLElement, nom: string): HTMLButtonElement {
  const b = [...el.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === nom);
  if (!b) {
    throw new Error(`Pas de bouton « ${nom} »`);
  }
  return b;
}

const compteur = (el: HTMLElement) => el.querySelector('.compteur')?.textContent?.trim();
/** Laisse Angular rafraîchir la vue après un clic ou un événement. */
const tic = () => new Promise((r) => setTimeout(r));

describe('Galerie', () => {
  it('compteur, boutons et textes alternatifs', async () => {
    const el = await monter([photo(1), photo(2), photo(3)]);
    expect(compteur(el)).toBe('1 / 3');
    const images = [...el.querySelectorAll('img')];
    expect(images.map((i) => i.alt)).toEqual([
      'Studio meublé lumineux, photo 1 sur 3',
      'Studio meublé lumineux, photo 2 sur 3',
      'Studio meublé lumineux, photo 3 sur 3',
    ]);
    expect(images[0].getAttribute('fetchpriority')).toBe('high');
    expect(images[0].getAttribute('loading')).toBe('eager');
    expect(images[1].getAttribute('loading')).toBe('lazy');
    expect(images.map((i) => i.getAttribute('sizes'))).toEqual(Array(3).fill('(min-width: 900px) 60vw, 100vw'));

    bouton(el, 'Photo suivante').click();
    await tic();
    expect(compteur(el)).toBe('2 / 3');
    bouton(el, 'Photo précédente').click();
    await tic();
    expect(compteur(el)).toBe('1 / 3');
    expect(bouton(el, 'Photo précédente').getAttribute('aria-disabled')).toBe('true');
  });

  it("les flèches du clavier passent d'une photo à l'autre, sans dépasser la dernière", async () => {
    const el = await monter([photo(1), photo(2), photo(3)]);
    const bande = el.querySelector<HTMLElement>('.bande')!;
    expect(bande.getAttribute('tabindex')).toBe('0');
    expect(bande.getAttribute('aria-label')).toBe("Photos de l'annonce");
    const fleche = (key: string) => {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      bande.dispatchEvent(e);
      return e;
    };
    expect(fleche('ArrowRight').defaultPrevented).toBe(true);
    fleche('ArrowRight');
    fleche('ArrowRight');
    await tic();
    expect(compteur(el)).toBe('3 / 3');
    expect(bouton(el, 'Photo suivante').getAttribute('aria-disabled')).toBe('true');
    fleche('ArrowLeft');
    await tic();
    expect(compteur(el)).toBe('2 / 3');
  });

  it('le compteur suit le défilement du doigt', async () => {
    const el = await monter([photo(1), photo(2), photo(3)]);
    const bande = el.querySelector<HTMLElement>('.bande')!;
    // jsdom ne calcule pas la mise en page : trois photos de 375 px côte à côte.
    [...bande.children].forEach((enfant, i) => Object.defineProperty(enfant, 'offsetLeft', { value: i * 375 }));
    Object.defineProperty(bande, 'clientWidth', { value: 375 });
    Object.defineProperty(bande, 'scrollWidth', { value: 1125 });
    Object.defineProperty(bande, 'scrollLeft', { value: 390, configurable: true });
    bande.dispatchEvent(new Event('scroll'));
    await tic();
    expect(compteur(el)).toBe('2 / 3');
    Object.defineProperty(bande, 'scrollLeft', { value: 750 });
    bande.dispatchEvent(new Event('scroll'));
    await tic();
    expect(compteur(el)).toBe('3 / 3');
  });

  it("pendant le défilement animé d'un bouton, le compteur ne recule pas", async () => {
    const el = await monter([photo(1), photo(2), photo(3)]);
    const bande = el.querySelector<HTMLElement>('.bande')!;
    [...bande.children].forEach((enfant, i) => Object.defineProperty(enfant, 'offsetLeft', { value: i * 375 }));
    Object.defineProperty(bande, 'clientWidth', { value: 375 });
    Object.defineProperty(bande, 'scrollWidth', { value: 1125 });
    const defiler = async (x: number) => {
      Object.defineProperty(bande, 'scrollLeft', { value: x, configurable: true });
      bande.dispatchEvent(new Event('scroll'));
      await tic();
    };
    bouton(el, 'Photo suivante').click();
    await tic();
    await defiler(100);
    expect(compteur(el)).toBe('2 / 3');
    await defiler(375);
    expect(compteur(el)).toBe('2 / 3');
    // Arrivé : le doigt reprend la main.
    await defiler(0);
    expect(compteur(el)).toBe('1 / 3');
  });

  it('une seule photo : ni compteur ni boutons', async () => {
    const el = await monter([photo(1)]);
    expect(el.querySelector('.compteur')).toBeNull();
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.querySelector('img')?.alt).toBe('Studio meublé lumineux, photo 1 sur 1');
  });

  it("sans photo : l'appareil photo à la place", async () => {
    const el = await monter([]);
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('bn-photo.vide')).not.toBeNull();
    expect(el.querySelector('.compteur')).toBeNull();
  });
});

