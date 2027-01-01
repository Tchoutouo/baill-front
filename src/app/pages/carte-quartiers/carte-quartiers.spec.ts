import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Periode, Quartier, StatsOnglet } from '../../api/modeles';
import { EcranService } from '../../commun/ecran';
import { CarteQuartiers } from './carte-quartiers';

const NBSP = '\u00a0';
const FINE = '\u202f';
const SVG = 'http://www.w3.org/2000/svg';
const RIEN: StatsOnglet = { count: 0, median: null };

function quartier(slug: string, name: string, x: number, y: number, mois: StatsOnglet, nuit: StatsOnglet = RIEN): Quartier {
  return { slug, name, aliases: [], map: { x, y }, parent: null, neighbors: [], stats: { mois, nuit } };
}

const QUARTIERS = [
  quartier('bastos', 'Bastos', 300, 146, { count: 3, median: null }, { count: 6, median: 15000 }),
  quartier('essos', 'Essos', 455, 272, { count: 1, median: null }),
  quartier('melen', 'Melen', 180, 304, { count: 14, median: 38000 }),
  quartier('odza', 'Odza', 455, 466, RIEN),
];

async function monter(options: { periode?: Periode; choisi?: string | null; large?: boolean } = {}) {
  const large = signal(options.large ?? true);
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: EcranService, useValue: { large } },
    ],
  });
  const fixture = TestBed.createComponent(CarteQuartiers);
  fixture.componentRef.setInput('quartiers', QUARTIERS);
  fixture.componentRef.setInput('periode', options.periode ?? 'mois');
  fixture.componentRef.setInput('choisi', options.choisi ?? null);
  const emis: (string | null)[] = [];
  fixture.componentInstance.choisir.subscribe((s) => emis.push(s));
  await fixture.whenStable();
  return { fixture, e: fixture.nativeElement as HTMLElement, emis, large };
}

function pastilles(e: HTMLElement): SVGGElement[] {
  return [...e.querySelectorAll<SVGGElement>('.pastille')];
}

function pastille(e: HTMLElement, nom: string): SVGGElement {
  return pastilles(e).find((p) => p.getAttribute('aria-label')!.startsWith(nom))!;
}

function texte(el: Element): string {
  return el.textContent!.replace(/[ \t\n\r]+/g, ' ').trim();
}

describe('CarteQuartiers', () => {
  it('une pastille par quartier qui a des annonces, le nom de chaque quartier', async () => {
    const { e } = await monter();

    const svg = e.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('group');
    expect(svg.getAttribute('aria-label')).toBe('Carte des quartiers de Yaoundé');
    expect(pastilles(e).map(texte)).toEqual(['3', '1', `38${FINE}000`]);

    const melen = pastille(e, 'Melen');
    expect(melen.namespaceURI).toBe(SVG);
    expect(melen.getAttribute('role')).toBe('button');
    expect(melen.getAttribute('tabindex')).toBe('0');
    expect(melen.getAttribute('aria-pressed')).toBe('false');
    expect(melen.getAttribute('aria-label')).toBe(`Melen${NBSP}: loyer médian 38${FINE}000${NBSP}FCFA par mois`);
    expect(melen.getAttribute('transform')).toBe('translate(180 280)');
    const fond = melen.querySelector('rect:not(.zone)')!;
    expect([fond.getAttribute('x'), fond.getAttribute('y'), fond.getAttribute('width'), fond.getAttribute('height'), fond.getAttribute('rx')]).toEqual([
      '-30',
      '-13',
      '60',
      '25',
      '12.5',
    ]);
    expect(melen.classList.contains('peu')).toBe(false);
    expect(pastille(e, 'Bastos').classList.contains('peu')).toBe(true);
    expect(pastille(e, 'Essos').getAttribute('aria-label')).toBe(`Essos${NBSP}: 1 annonce`);

    const noms = [...e.querySelectorAll('text.nom')];
    expect(noms.map(texte)).toEqual(['Bastos', 'Essos', 'Melen', 'Odza']);
    expect(noms[3].getAttribute('x')).toBe('455');
    expect(noms[3].getAttribute('y')).toBe('466');
    expect(pastilles(e).some((p) => p.getAttribute('aria-label')!.startsWith('Odza'))).toBe(false);
    expect(texte(e.querySelector('.legende')!)).toBe(`Loyer médian par mois, en FCFA. Pastille verte${NBSP}: moins de 5 annonces, leur nombre.`);
  });

  it("le fond : collines, lac et grands axes en SVG, décoratif", async () => {
    const { e } = await monter();

    const fond = e.querySelector('g.fond')!;
    expect(fond.getAttribute('aria-hidden')).toBe('true');
    expect(fond.querySelectorAll('path').length).toBeGreaterThan(10);
    expect(fond.querySelector('path')!.namespaceURI).toBe(SVG);
    expect(texte(fond)).toBe('Lac municipal');
  });

  it("l'onglet nuit change les chiffres et la légende", async () => {
    const { e } = await monter({ periode: 'nuit' });

    expect(pastilles(e).map(texte)).toEqual([`15${FINE}000`]);
    expect(pastille(e, 'Bastos').getAttribute('aria-label')).toBe(`Bastos${NBSP}: prix médian 15${FINE}000${NBSP}FCFA par nuit`);
    expect(texte(e.querySelector('.legende')!)).toBe(`Prix médian par nuit, en FCFA. Pastille verte${NBSP}: moins de 5 annonces, leur nombre.`);
  });

  it('choisir, puis enlever', async () => {
    const { e, emis, fixture } = await monter();

    pastille(e, 'Melen').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(emis).toEqual(['melen']);

    fixture.componentRef.setInput('choisi', 'melen');
    await fixture.whenStable();
    const melen = pastille(e, 'Melen');
    expect(melen.getAttribute('aria-pressed')).toBe('true');
    expect(melen.classList.contains('choisie')).toBe(true);
    expect(melen.getAttribute('transform')).toBe('translate(180 268)');
    const fond = melen.querySelector('rect:not(.zone)')!;
    expect([fond.getAttribute('x'), fond.getAttribute('y'), fond.getAttribute('width'), fond.getAttribute('height'), fond.getAttribute('rx')]).toEqual([
      '-36',
      '-16',
      '72',
      '31',
      '15.5',
    ]);
    expect(melen.querySelector('path')!.getAttribute('d')).toBe('M-6 15l6 7 6-7z');
    expect(pastille(e, 'Bastos').getAttribute('aria-pressed')).toBe('false');

    melen.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(emis).toEqual(['melen', null]);
  });

  it('au clavier : Entrée et Espace', async () => {
    const { e, emis } = await monter();

    pastille(e, 'Bastos').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const espace = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    pastille(e, 'Melen').dispatchEvent(espace);

    expect(emis).toEqual(['bastos', 'melen']);
    expect(espace.defaultPrevented).toBe(true);
    expect(pastille(e, 'Bastos').getAttribute('aria-label')).toBe(`Bastos${NBSP}: 3 annonces`);
  });

  it("le cadre suit l'écran", async () => {
    const { e, large, fixture } = await monter({ large: false });
    const svg = e.querySelector('svg')!;

    expect(svg.getAttribute('viewBox')).toBe('110 70 460 410');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMin meet');

    large.set(true);
    await fixture.whenStable();

    expect(svg.getAttribute('viewBox')).toBe('115 -7 450 575');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
  });
});
