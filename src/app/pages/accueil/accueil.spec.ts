import { LOCALE_ID, Provider, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ErreurApi } from '../../api/erreurs';
import { Carte, Fiche, Filtres, PageRecherche, Quartier, Ville } from '../../api/modeles';
import { RechercheApi } from '../../api/recherche.api';
import { ReferentielService } from '../../api/referentiel.service';
import { EcranService } from '../../commun/ecran';
import { InstallationService } from '../../commun/installation.service';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { SITE_URL } from '../../config';
import { Accueil } from './accueil';

function carte(n: number, periode: 'mois' | 'nuit'): Carte {
  return {
    reference: `BN-${periode}-${n}`,
    slug: `annonce-${n}`,
    title: `[Démo] Annonce ${n}`,
    type: 'studio',
    furnished: periode === 'nuit',
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'melen', name: 'Melen', status: 'valide' },
    photo: null,
    price_month: periode === 'mois' ? 30000 : null,
    entry_total: periode === 'mois' ? 90000 : null,
    commission: null,
    price_night: periode === 'nuit' ? 15000 : null,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}

function page(n: number, periode: 'mois' | 'nuit'): PageRecherche {
  return {
    data: Array.from({ length: n }, (_, i) => carte(i + 1, periode)),
    meta: { current_page: 1, last_page: 1, per_page: 10, total: n, tabs: { mois: 0, nuit: 0 }, neighbors: null },
  } as PageRecherche;
}

const QUARTIERS: Quartier[] = [
  { slug: 'melen', name: 'Melen', aliases: [], map: { x: 1, y: 1 }, parent: null, neighbors: [], stats: { mois: { count: 14, median: null }, nuit: { count: 2, median: null } } },
  { slug: 'bastos', name: 'Bastos', aliases: [], map: { x: 2, y: 2 }, parent: null, neighbors: [], stats: { mois: { count: 3, median: null }, nuit: { count: 5, median: null } } },
];

const CAMEROUN = { code: 'CM', name: 'Cameroun' };
const VILLES: Ville[] = [
  { slug: 'yaounde', name: 'Yaoundé', has_map: true, country: CAMEROUN, listings: 12 },
  { slug: 'douala', name: 'Douala', has_map: false, country: CAMEROUN, listings: 1 },
  { slug: 'garoua', name: 'Garoua', has_map: false, country: CAMEROUN, listings: 0 },
];

interface Options {
  nuit?: () => Observable<PageRecherche>;
  mois?: () => Observable<PageRecherche>;
  quartiers?: Quartier[];
  ville?: string;
  autres?: Provider[];
}

interface Montage {
  fixture: ComponentFixture<Accueil>;
  e: HTMLElement;
  rechercher: ReturnType<typeof vi.fn>;
  quartiersDe: ReturnType<typeof vi.fn>;
  choisir: ReturnType<typeof vi.fn>;
}

/** Une fiche telle que la garde HorsLigneService. */
function fiche(reference: string, periode: 'mois' | 'nuit'): Fiche {
  const { quartier, ...reste } = carte(1, periode);
  return {
    ...reste,
    reference,
    title: `Annonce ${reference}`,
    quartier: { ...quartier, map: null },
    stay: null,
    description: 'Vue sur la ville.',
    landmark: null,
    photos: [],
    equipments: [],
    entry: null,
    stay_deposit: null,
    publisher_info: { kind: 'proprietaire', first_name: null, initial: null, member_since: null },
  };
}

const coupure = () => throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable."));

async function monter(options: Options = {}): Promise<Montage> {
  const quartiers = signal(options.quartiers ?? QUARTIERS);
  const quartiersDe = vi.fn((_ville: string) => quartiers.asReadonly());
  const ville = signal(options.ville ?? 'yaounde');
  const choisir = vi.fn((slug: string) => ville.set(slug));
  const rechercher = vi.fn((f: Filtres) => (f.periode === 'nuit' ? (options.nuit ?? (() => of(page(4, 'nuit'))))() : (options.mois ?? (() => of(page(5, 'mois'))))()));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: SITE_URL, useValue: 'https://bailleurnet.com' },
      { provide: AnnoncesApi, useValue: { rechercher } },
      { provide: RechercheApi, useValue: { comprendre: vi.fn() } },
      { provide: ReferentielService, useValue: { villes: signal(VILLES), quartiersDe } },
      { provide: VilleChoisie, useValue: { slug: ville.asReadonly(), choisir } },
      ...(options.autres ?? []),
    ],
  });
  const fixture = TestBed.createComponent(Accueil);
  await fixture.whenStable();
  return { fixture, e: fixture.nativeElement, rechercher, quartiersDe, choisir };
}

const NBSP = '\u00a0';

describe('Accueil', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("les sections suivent l'ordre de la conception", async () => {
    const { e } = await monter();
    // Le champ puis les titres des sections, dans l'ordre du document (sans la feuille fermée du choix de la ville).
    const ordre = [...e.querySelectorAll('bn-champ-recherche, h2')].filter((el) => !el.closest('dialog')).map((el) =>
      el.tagName === 'H2' ? el.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() : 'champ',
    );
    expect(ordre).toEqual([
      'champ',
      "Ou partez d'un quartier",
      'Meublés à la nuit',
      'La visite est toujours gratuite.',
      'Logements au mois',
      'Vous louez un logement ou un meublé' + NBSP + '?',
    ]);
    expect(e.querySelector('h1')?.textContent?.trim()).toBe('Que cherchez-vous' + NBSP + '?');
    expect(e.querySelector('.sous-ligne')?.textContent?.trim()).toBe('Annonces relues par notre équipe, au Cameroun. La visite est toujours gratuite.');
  });

  it('le bandeau dit la règle et comment signaler une annonce', async () => {
    const { e } = await monter();
    const bandeau = e.querySelector<HTMLElement>('.bandeau')!;
    expect(bandeau.textContent).toContain("Personne n'a le droit de vous faire payer une visite sur BailleurNet.");
    const lien = [...bandeau.querySelectorAll('a')].find((a) => a.textContent?.includes('Comment signaler une annonce'))!;
    expect(lien.getAttribute('href')).toBe('/comment-ca-marche#signaler');
  });

  it("l'encadré des bailleurs mène à la publication", async () => {
    const { e } = await monter();
    const publier = [...e.querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Publier une annonce')!;
    expect(publier.getAttribute('href')).toBe('/publier');
  });

  it('une rangée de moins de 3 annonces est masquée', async () => {
    const { e } = await monter({ nuit: () => of(page(2, 'nuit')), mois: () => of(page(5, 'mois')) });
    const titres = [...e.querySelectorAll('bn-rangee h2')].map((h) => h.textContent?.trim());
    expect(titres).toEqual(['Logements au mois']);
    expect(e.querySelectorAll('bn-carte-annonce').length).toBe(5);
  });

  it('API arrêtée : la page reste, sans rangées', async () => {
    const delai = () => throwError(() => new ErreurApi(0, 'delai', "L'API n'a pas répondu à temps."));
    const { e } = await monter({ nuit: delai, mois: delai, quartiers: [] });
    expect(e.querySelector('bn-champ-recherche')).not.toBeNull();
    expect(e.querySelector('.bandeau')).not.toBeNull();
    expect(e.querySelectorAll('bn-rangee h2').length).toBe(0);
    expect(e.textContent).not.toContain("Ou partez d'un quartier");
  });

  it('10 annonces à la nuit, 10 au mois', async () => {
    const { rechercher } = await monter();
    expect(rechercher.mock.calls.map(([f, p, n]) => [f.periode, p, n])).toEqual([
      ['nuit', 1, 10],
      ['mois', 1, 10],
    ]);
    expect(rechercher.mock.calls[0][0]).toEqual({
      ville: 'yaounde',
      periode: 'nuit',
      type: null,
      meuble: null,
      quartier: [],
      min: null,
      max: null,
      equipements: [],
      arrivee: null,
      depart: null,
    });
  });

  it('raccourci de quartier', async () => {
    const { e } = await monter();
    const liens = [...e.querySelectorAll<HTMLAnchorElement>('.quartiers a')];
    expect(liens.map((a) => a.textContent?.trim())).toEqual(['Melen', 'Bastos']);
    expect(liens[0].getAttribute('href')).toBe('/recherche?periode=mois&quartier=melen');
  });

  it('la ville choisie : le sélecteur la dit, les quartiers populaires viennent de sa liste', async () => {
    const { e, quartiersDe } = await monter({ ville: 'douala' });
    expect(e.querySelector('button.ville')?.textContent?.trim()).toBe('Douala');
    expect(quartiersDe).toHaveBeenCalledWith('douala');
    expect(quartiersDe).not.toHaveBeenCalledWith('yaounde');
    const liens = [...e.querySelectorAll<HTMLAnchorElement>('.quartiers a')];
    expect(liens[0].getAttribute('href')).toBe('/recherche?ville=douala&periode=mois&quartier=melen');
  });

  it('la ville choisie : les rangées en viennent, et leurs liens « Tout voir » aussi', async () => {
    const { e, rechercher } = await monter({ ville: 'douala' });
    expect(rechercher.mock.calls.map(([f]) => [f.periode, f.ville])).toEqual([
      ['nuit', 'douala'],
      ['mois', 'douala'],
    ]);
    const toutVoir = [...e.querySelectorAll<HTMLAnchorElement>('a.tout-voir')].map((a) => a.getAttribute('href'));
    expect(toutVoir).toEqual(['/recherche?ville=douala&periode=nuit', '/recherche?ville=douala&periode=mois']);
  });

  it('choisir une autre ville la retient', async () => {
    const { fixture, e, choisir, quartiersDe } = await monter();
    e.querySelector<HTMLButtonElement>('button.ville')!.click();
    const garoua = [...e.querySelectorAll<HTMLButtonElement>('dialog li button')].find((b) => b.textContent?.includes('Garoua'))!;
    garoua.click();
    await fixture.whenStable();
    expect(choisir).toHaveBeenCalledWith('garoua');
    expect(quartiersDe).toHaveBeenLastCalledWith('garoua');
    expect(e.querySelector('button.ville')?.textContent?.trim()).toBe('Garoua');
  });

  it('une ville retenue qui n\'est plus ouverte : Yaoundé', async () => {
    const { e, quartiersDe } = await monter({ ville: 'kribi' });
    expect(e.querySelector('button.ville')?.textContent?.trim()).toBe('Yaoundé');
    expect(quartiersDe).toHaveBeenLastCalledWith('yaounde');
  });

  it('« Tout voir » mène aux résultats de la rangée', async () => {
    const { e } = await monter();
    const toutVoir = [...e.querySelectorAll<HTMLAnchorElement>('a.tout-voir')].map((a) => a.getAttribute('href'));
    expect(toutVoir).toEqual(['/recherche?periode=nuit', '/recherche?periode=mois']);
  });

  it('titre, description et adresse canonique', async () => {
    await monter();
    expect(TestBed.inject(Title).getTitle()).toBe('Location de chambres, studios et meublés au Cameroun | BailleurNet');
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Chambres, studios, appartements et meublés à louer à Yaoundé, Douala et dans les autres villes du Cameroun, au mois ou à la nuit. Annonces relues par notre équipe ; la visite est toujours gratuite.',
    );
    expect(document.head.querySelector('link[rel="canonical"]:not([hreflang])')?.getAttribute('href')).toBe('https://bailleurnet.com/');
  });

  it('sans IntersectionObserver, pas de barre compacte et aucune erreur', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { e } = await monter();
    expect(e.querySelector('.barre-compacte')).toBeNull();
  });

  it('la barre compacte apparaît quand le champ sort de l’écran, et y ramène', async () => {
    let rappel: ((entrees: Partial<IntersectionObserverEntry>[]) => void) | null = null;
    let observe: Element | null = null;
    const deconnecter = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(r: (entrees: Partial<IntersectionObserverEntry>[]) => void) {
          rappel = r;
        }
        observe(cible: Element) {
          observe = cible;
        }
        disconnect = deconnecter;
      },
    );
    const defiler = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const { fixture, e } = await monter();
    expect(observe).toBe(e.querySelector('bn-champ-recherche'));
    expect(e.querySelector('.barre-compacte')).toBeNull();

    rappel!([{ isIntersecting: false, boundingClientRect: { bottom: -20 } as DOMRectReadOnly }]);
    await fixture.whenStable();
    const bouton = e.querySelector<HTMLButtonElement>('.barre-compacte button')!;
    expect(bouton.textContent?.trim()).toBe('Que cherchez-vous\u00a0?');

    bouton.click();
    expect(defiler).toHaveBeenCalled();
    expect(document.activeElement).toBe(e.querySelector('bn-champ-recherche input'));

    rappel!([{ isIntersecting: true, boundingClientRect: { bottom: 300 } as DOMRectReadOnly }]);
    await fixture.whenStable();
    expect(e.querySelector('.barre-compacte')).toBeNull();

    fixture.destroy();
    expect(deconnecter).toHaveBeenCalled();
  });

  it('hors connexion : dernières annonces consultées', async () => {
    localStorage.setItem('bn.hors-ligne', JSON.stringify([fiche('BN-0002', 'nuit'), fiche('BN-0001', 'mois')]));
    const { e } = await monter({ nuit: coupure, mois: coupure });
    const rangees = [...e.querySelectorAll('bn-rangee')].filter((r) => r.querySelector('h2'));
    expect(rangees.map((r) => r.querySelector('h2')?.textContent?.trim())).toEqual(['Dernières annonces consultées']);
    const cartes = rangees[0].querySelectorAll('bn-carte-annonce');
    expect(cartes.length).toBe(2);
    expect(cartes[0].querySelector('a')?.getAttribute('href')).toBe('/annonce/BN-0002/annonce-1');
    expect(cartes[0].textContent).toContain('par nuit');
    expect(cartes[1].textContent).toContain('par mois');
    // Sans connexion, « Tout voir » ne mènerait nulle part.
    expect(rangees[0].querySelector('.tout-voir')).toBeNull();
  });

  it('une seule rangée en panne : pas de « Dernières annonces consultées »', async () => {
    localStorage.setItem('bn.hors-ligne', JSON.stringify([fiche('BN-0002', 'nuit'), fiche('BN-0001', 'mois')]));
    const { e } = await monter({ nuit: coupure });
    expect(e.textContent).not.toContain('Dernières annonces consultées');
    expect([...e.querySelectorAll('bn-rangee h2')].map((h) => h.textContent?.trim())).toEqual(['Logements au mois']);
  });

  it("la carte « Installer BailleurNet » vient après l'encadré des bailleurs", async () => {
    const installation = { invite: signal(true), estIos: false, estInstallee: false, masquee: signal(false), installer: vi.fn(), masquer: vi.fn() };
    // Le test tourne sur 1024 px : on simule un téléphone.
    const { e } = await monter({
      autres: [
        { provide: InstallationService, useValue: installation },
        { provide: EcranService, useValue: { large: signal(false) } },
      ],
    });
    const carte = e.querySelector('bn-carte-installer')!;
    expect(carte.textContent).toContain('Installer BailleurNet');
    expect(e.querySelector('.bailleurs')!.compareDocumentPosition(carte) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
