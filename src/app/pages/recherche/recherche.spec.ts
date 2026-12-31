import { LOCALE_ID, RESPONSE_INIT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title, By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ErreurApi } from '../../api/erreurs';
import { Carte, Filtres, PageRecherche, Quartier, StatsOnglet, Ville } from '../../api/modeles';
import { RechercheApi } from '../../api/recherche.api';
import { ReferentielService } from '../../api/referentiel.service';
import { SITE_URL } from '../../config';
import { FILTRES_VIDES } from '../../regles/filtres-url';
import { EcranService } from '../../commun/ecran';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { CarteAnnonce } from '../../ui/carte-annonce/carte-annonce';
import { Recherche } from './recherche';

const NBSP = '\u00a0';
const FINE = '\u202f';

function quartier(slug: string, name: string, n: number): Quartier {
  return {
    slug,
    name,
    aliases: [],
    map: { x: n, y: n },
    parent: null,
    neighbors: [],
    stats: { mois: { count: n, median: null }, nuit: { count: 0, median: null } },
  };
}

const QUARTIERS = [quartier('melen', 'Melen', 9), quartier('obili', 'Obili', 5), quartier('bastos', 'Bastos', 7)];
const DOUALA = [quartier('bonapriso', 'Bonapriso', 1), quartier('akwa', 'Akwa', 3)];
const CAMEROUN = { code: 'CM', name: 'Cameroun' };
const VILLES: Ville[] = [
  { slug: 'yaounde', name: 'Yaoundé', has_map: true, country: CAMEROUN, listings: 14 },
  { slug: 'douala', name: 'Douala', has_map: false, country: CAMEROUN, listings: 4 },
  { slug: 'garoua', name: 'Garoua', has_map: false, country: CAMEROUN, listings: 0 },
];

/** Melen sur la carte, à sa vraie place, avec 14 annonces au mois et une médiane. */
function melenSurLaCarte(mois: StatsOnglet = { count: 14, median: 38000 }): Quartier {
  return { ...quartier('melen', 'Melen', 0), map: { x: 180, y: 304 }, stats: { mois, nuit: { count: 0, median: null } } };
}

function carte(n: number): Carte {
  return {
    reference: `BN-${n}`,
    slug: `annonce-${n}`,
    title: `[Démo] Annonce ${n}`,
    type: 'chambre',
    furnished: false,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'melen', name: 'Melen', status: 'valide' },
    photo: null,
    price_month: 30000,
    entry_total: 90000,
    commission: null,
    price_night: 12000,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}

function resultat(cartes: Carte[], meta: Partial<PageRecherche['meta']> = {}): PageRecherche {
  return {
    data: cartes,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 20,
      total: cartes.length,
      tabs: { mois: cartes.length, nuit: 0 },
      neighbors: null,
      without_filter: null,
      ...meta,
    },
  };
}

describe('Recherche', () => {
  let rechercher: ReturnType<typeof vi.fn<(f: Filtres, page: number) => Observable<PageRecherche>>>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let harness: RouterTestingHarness;
  let init: ResponseInit;
  let ecranLarge: ReturnType<typeof signal<boolean>>;
  let retenue: ReturnType<typeof signal<string>>;

  /** large : la largeur que voit EcranService (la fenêtre de jsdom, 1024 px, applique toujours le CSS d'ordinateur). */
  let villes: ReturnType<typeof signal<Ville[]>>;
  let villesVenues: ReturnType<typeof signal<boolean>>;

  function configurer(
    options: { avecReponse?: boolean; large?: boolean; carte?: Quartier[]; retenue?: string; villesVenues?: boolean } = {},
  ): void {
    const avecReponse = options.avecReponse ?? false;
    ecranLarge = signal(options.large ?? true);
    rechercher = vi.fn((_f: Filtres, _p: number) => of(resultat([carte(1), carte(2), carte(3)], { total: 14, tabs: { mois: 14, nuit: 2 } })));
    init = {};
    const quartiers = signal(QUARTIERS);
    const douala = signal(DOUALA);
    const quartiersDe = (ville: string) => (ville === 'douala' ? douala : quartiers);
    retenue = signal(options.retenue ?? 'yaounde');
    villesVenues = signal(options.villesVenues ?? true);
    villes = signal(villesVenues() ? VILLES : []);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'recherche', component: Recherche }]),
        { provide: AnnoncesApi, useValue: { rechercher } },
        { provide: RechercheApi, useValue: { comprendre: vi.fn() } },
        {
          provide: ReferentielService,
          useValue: {
            villes,
            villesVenues,
            ville: (slug: string) => VILLES.find((v) => v.slug === slug),
            nomVille: (slug: string) => VILLES.find((v) => v.slug === slug)?.name ?? slug,
            quartiersDe,
            // Toute ville a ici des quartiers sur la carte : seule `has_map` décide de la montrer.
            quartiersCarteDe: () => signal(options.carte ?? QUARTIERS),
            equipements: signal([]),
            nomQuartier: (ville: string, slug: string) => quartiersDe(ville)().find((q) => q.slug === slug)?.name ?? null,
            libelleEquipement: () => null,
            chargerEquipements: vi.fn(),
          },
        },
        { provide: SITE_URL, useValue: 'https://bailleurnet.com' },
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EcranService, useValue: { large: ecranLarge } },
        { provide: VilleChoisie, useValue: { slug: retenue.asReadonly(), choisir: (slug: string) => retenue.set(slug) } },
        ...(avecReponse ? [{ provide: RESPONSE_INIT, useValue: init }] : []),
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  }

  async function ouvrir(url: string): Promise<HTMLElement> {
    harness ??= await RouterTestingHarness.create();
    await harness.navigateByUrl(url, Recherche);
    await harness.fixture.whenStable();
    return harness.routeNativeElement!;
  }

  async function cliquer(cible: Element): Promise<void> {
    (cible as HTMLElement).click();
    await harness.fixture.whenStable();
  }

  function bouton(el: HTMLElement, libelle: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => texte(b) === libelle);
  }

  /** La feuille des filtres (celle du choix de la ville la précède dans la page). */
  function feuilleFiltres(el: HTMLElement): HTMLDialogElement {
    return [...el.querySelectorAll('dialog')].find((d) => !d.closest('bn-choix-ville'))!;
  }

  function texte(el: Element): string {
    // Seuls les blancs ordinaires se resserrent : les espaces insécables font partie du texte attendu.
    return el.textContent!.replace(/[ \t\n\r]+/g, ' ').replace(/^ | $/g, '');
  }

  beforeEach(() => {
    harness = undefined!;
  });

  it("lit l'adresse et n'envoie que des valeurs valides", async () => {
    configurer();

    const el = await ouvrir('/recherche?periode=mois&type=chambre&max=abc&quartier=melen&page=0&type2=x');

    expect(rechercher).toHaveBeenCalledTimes(1);
    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, type: 'chambre', quartier: ['melen'], max: null }, 1);
    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(3);
  });

  it('?ville=douala : la recherche, le sélecteur, les onglets, le titre et la ville retenue', async () => {
    configurer();
    const el = await ouvrir('/recherche?ville=douala&periode=mois');

    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, ville: 'douala' }, 1);
    expect(texte(el.querySelector('button.ville')!)).toBe('Douala');
    expect(el.querySelectorAll<HTMLAnchorElement>('nav.onglets a')[1].getAttribute('href')).toBe('/recherche?ville=douala&periode=nuit');
    expect(TestBed.inject(Title).getTitle()).toBe('Logements au mois à Douala | BailleurNet');
    expect(retenue()).toBe('douala');
  });

  it('?ville=douala : le panneau des filtres liste les quartiers de Douala', async () => {
    configurer();
    const el = await ouvrir('/recherche?ville=douala');
    await cliquer(el.querySelector('button.filtres')!);
    expect([...el.querySelectorAll('bn-panneau-filtres .cases label')].map(texte)).toEqual(['Akwa', 'Bonapriso']);
  });

  it("l'adresse fait foi : un ancien lien sans ville est à Yaoundé, et Yaoundé devient la ville retenue", async () => {
    configurer({ retenue: 'douala' });
    const el = await ouvrir('/recherche?quartier=melen');

    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, quartier: ['melen'] }, 1);
    expect(texte(el.querySelector('button.ville')!)).toBe('Yaoundé');
    expect(retenue()).toBe('yaounde');
  });

  it("une ville que la liste ne connaît pas (lien ancien, faute de frappe, ville fermée) : Yaoundé, sans erreur de l'API", async () => {
    configurer({ retenue: 'douala' });
    const el = await ouvrir('/recherche?ville=libreville&quartier=akwa');

    expect(rechercher).toHaveBeenCalledWith(FILTRES_VIDES, 1);
    expect(rechercher.mock.calls.some(([f]) => f.ville === 'libreville')).toBe(false);
    expect(texte(el.querySelector('button.ville')!)).toBe('Yaoundé');
    expect(retenue()).toBe('yaounde');
  });

  it("une autre ville que Yaoundé attend la liste des villes avant d'appeler l'API", async () => {
    configurer({ villesVenues: false });
    await ouvrir('/recherche?ville=douala');
    expect(rechercher).not.toHaveBeenCalled();
    expect(retenue()).toBe('yaounde');

    villes.set(VILLES);
    villesVenues.set(true);
    await harness.fixture.whenStable();

    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, ville: 'douala' }, 1);
    expect(retenue()).toBe('douala');
  });

  it('choisir une autre ville : même période, sans quartier, page 1', async () => {
    configurer();
    const el = await ouvrir('/recherche?periode=nuit&quartier=melen&page=2');

    await cliquer(el.querySelector('button.ville')!);
    const garoua = [...el.querySelectorAll<HTMLButtonElement>('bn-choix-ville li button')].find((b) => texte(b).startsWith('Garoua'))!;
    await cliquer(garoua);

    expect(navigate).toHaveBeenLastCalledWith(['/recherche'], { queryParams: { ville: 'garoua', periode: 'nuit' } });
  });

  it('une ville sans annonce : « Pas encore d’annonce à Garoua » et « Publier une annonce »', async () => {
    configurer();
    rechercher.mockReturnValue(of(resultat([], { total: 0, tabs: { mois: 0, nuit: 0 } })));
    const el = await ouvrir('/recherche?ville=garoua');

    expect(texte(el.querySelector('.vide .titre-vide')!)).toBe("Pas encore d'annonce à Garoua");
    const lien = [...el.querySelectorAll('.vide a')].find((a) => texte(a) === 'Publier une annonce')!;
    expect(lien.getAttribute('href')).toBe('/publier');
    expect(el.textContent).not.toContain("Aucune annonce ne correspond pour l'instant.");
  });

  it('une ville sans annonce avec un filtre : le message de la recherche vide, et « Voir toutes les annonces » de la ville', async () => {
    configurer();
    rechercher.mockReturnValue(of(resultat([], { total: 0, tabs: { mois: 0, nuit: 0 } })));
    const el = await ouvrir('/recherche?ville=garoua&type=studio');

    expect(texte(el.querySelector('.vide .titre-vide')!)).toBe("Aucune annonce ne correspond pour l'instant.");
    const lien = [...el.querySelectorAll('a')].find((a) => texte(a) === 'Voir toutes les annonces')!;
    expect(lien.getAttribute('href')).toBe('/recherche?ville=garoua&periode=mois');
  });

  it('les onglets et leur nombre', async () => {
    configurer();

    const el = await ouvrir('/recherche?periode=mois&quartier=melen&page=2');
    const [mois, nuit] = [...el.querySelectorAll<HTMLAnchorElement>('nav.onglets a')];

    expect(texte(mois)).toBe('Au mois 14');
    expect(texte(nuit)).toBe('À la nuit 2');
    expect(mois.getAttribute('aria-current')).toBe('page');
    expect(nuit.getAttribute('aria-current')).toBeNull();
    expect(nuit.getAttribute('href')).toBe('/recherche?periode=nuit&quartier=melen');
    expect(mois.getAttribute('href')).toBe('/recherche?periode=mois&quartier=melen');
  });

  it('retirer une étiquette', async () => {
    configurer();
    const el = await ouvrir('/recherche?q=chambre%20%C3%A0%20Melen&periode=mois&type=chambre&quartier=melen');

    await cliquer(el.querySelector('button[aria-label="Retirer le filtre Melen"]')!);

    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { q: 'chambre à Melen', periode: 'mois', type: 'chambre' } });
  });

  it('la ligne du nombre', async () => {
    configurer();
    const el = await ouvrir('/recherche?periode=mois');
    expect(texte(el.querySelector('.nombre')!)).toBe("14 annonces, les plus récentes d'abord");

    rechercher.mockReturnValue(of(resultat([carte(1)], { total: 1 })));
    await ouvrir('/recherche?periode=nuit');
    expect(texte(el.querySelector('.nombre')!)).toBe('1 annonce');

    rechercher.mockReturnValue(of(resultat([carte(1)], { total: 1234, last_page: 62 })));
    await ouvrir('/recherche?periode=mois&type=studio');
    expect(texte(el.querySelector('.nombre')!)).toBe(`1${FINE}234 annonces, les plus récentes d'abord`);
    expect(texte(el.querySelector('bn-pagination')!)).toContain('Page 1 sur 62');
  });

  it('partie non comprise : raccourcis de quartier', async () => {
    configurer();
    const el = await ouvrir('/recherche?q=chambre%20moderne&periode=mois&type=chambre&nc=moderne');

    expect(el.textContent).toContain('Ou choisissez un quartier');
    await cliquer(bouton(el, 'Melen')!);
    expect(navigate).toHaveBeenCalledWith(['/recherche'], {
      queryParams: { q: 'chambre moderne', periode: 'mois', type: 'chambre', quartier: 'melen', nc: 'moderne' },
    });

    await ouvrir('/recherche?q=chambre%20moderne&periode=mois&quartier=melen&nc=moderne');
    expect(el.textContent).not.toContain('Ou choisissez un quartier');
  });

  it('rien ne correspond', async () => {
    configurer();
    rechercher.mockReturnValue(
      of(
        resultat([], {
          total: 0,
          without_filter: { quartier: 3, max: 0 },
          neighbors: { quartiers: [{ slug: 'obili', name: 'Obili' }], data: [carte(7)] },
        }),
      ),
    );

    const el = await ouvrir('/recherche?periode=mois&quartier=melen&max=30000');

    expect(el.textContent).toContain("Aucune annonce ne correspond pour l'instant.");
    expect(el.textContent).toContain(`Essayez sans l'un de vos filtres${NBSP}:`);
    const sans = [...el.querySelectorAll('.vide .sans button')].map(texte);
    expect(sans).toEqual([`Sans «${NBSP}Melen${NBSP}»${NBSP}: 3 annonces`]);
    expect(el.textContent).toContain(`Dans les quartiers voisins${NBSP}: Obili`);
    expect(el.querySelectorAll('.vide bn-carte-annonce').length).toBe(1);
    expect(el.querySelector('.nombre')).toBeNull();

    await cliquer(el.querySelector('.vide .sans button')!);
    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { periode: 'mois', max: '30000' } });
  });

  it('rien ne correspond, sans quartiers voisins : le lien vers toutes les annonces de l’onglet', async () => {
    configurer();
    rechercher.mockReturnValue(of(resultat([], { total: 0, without_filter: { type: 1 }, tabs: { mois: 0, nuit: 0 } })));

    const el = await ouvrir('/recherche?periode=nuit&type=maison&arrivee=2027-01-08&depart=2027-01-11');

    expect([...el.querySelectorAll('.vide .sans button')].map(texte)).toEqual([`Sans «${NBSP}Maison${NBSP}»${NBSP}: 1 annonce`]);
    const lien = [...el.querySelectorAll('a')].find((a) => texte(a) === 'Voir toutes les annonces')!;
    expect(lien.getAttribute('href')).toBe('/recherche?periode=nuit');
  });

  it('API arrêtée : message, Réessayer et 503', async () => {
    configurer({ avecReponse: true });
    rechercher.mockReturnValue(throwError(() => new ErreurApi(0, 'delai', "L'API n'a pas répondu à temps.")));

    const el = await ouvrir('/recherche?periode=mois');

    expect(el.textContent).toContain("Les annonces ne peuvent pas s'afficher pour l'instant.");
    expect(init.status).toBe(503);
    expect(el.querySelector('bn-carte-annonce')).toBeNull();

    rechercher.mockReturnValue(of(resultat([carte(1)])));
    await cliquer(bouton(el, 'Réessayer')!);
    expect(rechercher).toHaveBeenCalledTimes(2);
    expect(el.textContent).not.toContain("Les annonces ne peuvent pas s'afficher pour l'instant.");
    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(1);
  });

  it('trop de demandes à l’API (429) : 503 avec Retry-After, jamais la page d’erreur en 200', async () => {
    configurer({ avecReponse: true });
    rechercher.mockReturnValue(throwError(() => new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.', {}, 30)));
    await ouvrir('/recherche?periode=mois');
    expect(init.status).toBe(503);
    expect(new Headers(init.headers).get('Retry-After')).toBe('30');
  });

  it('une requête refusée (422) affiche le message sans répondre 503', async () => {
    configurer({ avecReponse: true });
    rechercher.mockReturnValue(throwError(() => new ErreurApi(422, null, 'Les données sont invalides.')));

    const el = await ouvrir('/recherche?periode=mois');

    expect(el.textContent).toContain("Les annonces ne peuvent pas s'afficher pour l'instant.");
    expect(init.status).toBeUndefined();
  });

  it('jamais indexée', async () => {
    configurer();

    await ouvrir('/recherche?periode=nuit&quartier=melen');

    expect(TestBed.inject(Title).getTitle()).toBe('Meublés à la nuit à Melen | BailleurNet');
    expect(TestBed.inject(Meta).getTag('name="robots"')!.content).toBe('noindex,follow');
    expect(document.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe('https://bailleurnet.com/recherche');
  });

  it("le texte d'une étiquette ouvre les filtres sur sa section ; appliquer navigue en page 1", async () => {
    configurer();
    const el = await ouvrir('/recherche?periode=mois&max=40000&page=3');
    const dialogue = feuilleFiltres(el);
    expect(dialogue.open).toBe(false);

    await cliquer(bouton(el, `40${FINE}000${NBSP}FCFA max`)!);

    expect(dialogue.open).toBe(true);
    const min = [...dialogue.querySelectorAll('label')].find((l) => texte(l) === 'Minimum (FCFA)')!.control as HTMLInputElement;
    expect(document.activeElement).toBe(min);

    const max = [...dialogue.querySelectorAll('label')].find((l) => texte(l) === 'Maximum (FCFA)')!.control as HTMLInputElement;
    max.value = '30000';
    max.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    await cliquer(bouton(el, 'Voir les annonces')!);

    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { periode: 'mois', max: '30000' } });
    expect(dialogue.open).toBe(false);
  });

  it('le bouton Filtres compte les filtres actifs ; « Plus de filtres » ouvre aussi la feuille', async () => {
    configurer();
    const el = await ouvrir('/recherche?periode=mois&type=chambre&quartier=melen&max=40000&nc=moderne');

    expect(texte(el.querySelector('button.filtres')!)).toBe('Filtres 3');
    await cliquer(bouton(el, 'Plus de filtres')!);
    expect(feuilleFiltres(el).open).toBe(true);
  });

  it('les cartes : période de l’onglet, dates de l’adresse, les deux premières prioritaires', async () => {
    configurer();
    await ouvrir('/recherche?periode=nuit&arrivee=2027-01-08&depart=2027-01-11');

    const cartes = harness.fixture.debugElement.queryAll(By.directive(CarteAnnonce)).map((d) => d.componentInstance as CarteAnnonce);
    expect(cartes.map((c) => c.prioritaire())).toEqual([true, true, false]);
    expect(cartes[0].periode()).toBe('nuit');
    expect(cartes[0].dates()).toEqual({ arrivee: '2027-01-08', depart: '2027-01-11' });
  });

  it('retirer la partie non comprise ne relance pas la recherche', async () => {
    configurer();
    await ouvrir('/recherche?q=chambre%20moderne&periode=mois&type=chambre&nc=moderne');

    await ouvrir('/recherche?q=chambre%20moderne&periode=mois&type=chambre');

    expect(rechercher).toHaveBeenCalledTimes(1);
  });

  it("les noms des équipements sont demandés quand l'adresse en filtre", async () => {
    configurer();
    const referentiel = TestBed.inject(ReferentielService);

    await ouvrir('/recherche?periode=mois');
    expect(referentiel.chargerEquipements).not.toHaveBeenCalled();

    await ouvrir('/recherche?periode=mois&equipements=forage');
    expect(referentiel.chargerEquipements).toHaveBeenCalled();
  });

  it('retirer une étiquette au clavier (téléphone) : le focus revient au bouton Filtres, pas en haut de la page', async () => {
    configurer({ large: false });
    navigate.mockRestore();
    const el = await ouvrir('/recherche?periode=mois&type=chambre&quartier=melen');
    // La fenêtre de jsdom fait 1024 px : la mise en page du téléphone, où seul le bouton Filtres est visible.
    el.querySelector<HTMLElement>('.filtres')!.style.display = 'inline-flex';
    el.querySelector<HTMLElement>('.plus')!.style.display = 'none';
    const croix = el.querySelector<HTMLButtonElement>('.etiquette .retirer')!;
    croix.focus();

    await cliquer(croix);

    expect(TestBed.inject(Router).url).toBe('/recherche?periode=mois&quartier=melen');
    expect(document.activeElement).toBe(el.querySelector('.filtres'));
  });

  it("« Voir les annonces » (ordinateur) : l'étiquette qui a ouvert la feuille a changé, le focus va à « Plus de filtres »", async () => {
    configurer({ large: true });
    navigate.mockRestore();
    const el = await ouvrir('/recherche?periode=mois&type=chambre');
    const etiquette = el.querySelector<HTMLButtonElement>('.etiquette .texte')!;
    etiquette.focus();
    await cliquer(etiquette);
    const studio = el.querySelector<HTMLInputElement>('dialog input[type=radio][value=studio]')!;
    studio.click();
    await harness.fixture.whenStable();

    await cliquer(bouton(el, 'Voir les annonces')!);

    expect(TestBed.inject(Router).url).toBe('/recherche?periode=mois&type=studio');
    expect(feuilleFiltres(el).open).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('.plus'));
  });

  function pastilleDe(el: HTMLElement, nom: string): SVGGElement {
    return el.querySelector<SVGGElement>(`bn-carte-quartiers .pastille[aria-label^="${nom}"]`)!;
  }

  it('la carte des quartiers reçoit les quartiers, l’onglet et le quartier choisi', async () => {
    configurer({ carte: [melenSurLaCarte()] });
    const el = await ouvrir('/recherche?periode=mois&quartier=melen');

    const melen = pastilleDe(el, 'Melen');
    expect(melen.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.carte bn-carte-quartiers')).not.toBeNull();
  });

  it('toucher Melen sur la carte remplace le filtre de quartier, en page 1', async () => {
    configurer({ carte: [melenSurLaCarte()] });
    const el = await ouvrir('/recherche?periode=mois&quartier=bastos,essos&page=2');

    pastilleDe(el, 'Melen').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await harness.fixture.whenStable();

    expect(navigate).toHaveBeenLastCalledWith(['/recherche'], { queryParams: { periode: 'mois', quartier: 'melen' } });
  });

  it('toucher le quartier choisi enlève le filtre de quartier', async () => {
    configurer({ carte: [melenSurLaCarte()] });
    const el = await ouvrir('/recherche?periode=mois&type=chambre&quartier=melen');

    pastilleDe(el, 'Melen').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await harness.fixture.whenStable();

    expect(navigate).toHaveBeenLastCalledWith(['/recherche'], { queryParams: { periode: 'mois', type: 'chambre' } });
  });

  it('une ville sans carte (has_map faux) : ni carte ni bouton Carte, même avec des quartiers placés', async () => {
    configurer({ carte: [melenSurLaCarte()] });
    const el = await ouvrir('/recherche?ville=douala');

    expect(el.querySelector('bn-carte-quartiers')).toBeNull();
    expect(bouton(el, 'Carte')).toBeUndefined();
  });

  it('ville sans carte : ni carte ni bouton Carte', async () => {
    configurer({ carte: [] });
    const el = await ouvrir('/recherche?periode=mois');

    expect(el.querySelector('bn-carte-quartiers')).toBeNull();
    expect(bouton(el, 'Carte')).toBeUndefined();
    expect(el.querySelector(':scope > .corps')!.classList.contains('avec-carte')).toBe(false);
  });

  it('téléphone : « Carte » montre la carte, toucher Melen ouvre son panneau, « Voir les 9 à Melen » revient à la liste', async () => {
    configurer({ large: false, carte: [melenSurLaCarte()] });
    navigate.mockRestore();
    rechercher.mockImplementation(() => of(resultat([carte(1), carte(2)], { total: 9, tabs: { mois: 9, nuit: 0 } })));
    const el = await ouvrir('/recherche?periode=mois');
    const corps = el.querySelector(':scope > .corps')!;
    expect(corps.classList.contains('vue-carte')).toBe(false);
    expect(el.querySelector('.panneau-quartier')).toBeNull();

    await cliquer(bouton(el, 'Carte')!);
    expect(corps.classList.contains('vue-carte')).toBe(true);
    expect(bouton(el, 'Liste')).toBeDefined();

    pastilleDe(el, 'Melen').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/recherche?periode=mois&quartier=melen');
    const panneau = el.querySelector('.panneau-quartier')!;
    expect(texte(panneau.querySelector('h2')!)).toBe('Melen');
    // Le nombre des résultats de la recherche (9), pas celui de la pastille (14) : le bouton annonce ce que la liste montrera.
    expect(texte(panneau.querySelector('.compte-quartier')!)).toBe('9 annonces au mois');
    expect(panneau.querySelectorAll('bn-carte-annonce').length).toBe(1);

    await cliquer(bouton(el, 'Voir les 9 à Melen')!);

    expect(corps.classList.contains('vue-carte')).toBe(false);
    expect(bouton(el, 'Carte')).toBeDefined();
    expect(document.activeElement).toBe(el.querySelector('.nombre'));
  });

  it("téléphone, une seule annonce dans le quartier : « Voir l'annonce à Melen »", async () => {
    configurer({ large: false, carte: [melenSurLaCarte({ count: 1, median: null })] });
    rechercher.mockImplementation(() => of(resultat([carte(1)], { total: 1, tabs: { mois: 1, nuit: 0 } })));
    const el = await ouvrir('/recherche?periode=nuit&quartier=melen');

    await cliquer(bouton(el, 'Carte')!);

    expect(texte(el.querySelector('.panneau-quartier .compte-quartier')!)).toBe('1 annonce à la nuit');
    expect(bouton(el, "Voir l'annonce à Melen")).toBeDefined();
  });

  it('téléphone, rien dans le quartier avec ces filtres : le panneau le dit et ramène à la liste', async () => {
    configurer({ large: false, carte: [melenSurLaCarte()] });
    rechercher.mockImplementation(() => of(resultat([], { total: 0, tabs: { mois: 0, nuit: 0 } })));
    const el = await ouvrir('/recherche?periode=mois&type=maison&quartier=melen');

    await cliquer(bouton(el, 'Carte')!);

    const panneau = el.querySelector('.panneau-quartier')!;
    expect(panneau.querySelector('bn-carte-annonce')).toBeNull();
    expect(texte(panneau)).toContain("Aucune annonce ne correspond pour l'instant.");
    await cliquer(bouton(el, 'Voir la liste')!);
    expect(el.querySelector(':scope > .corps')!.classList.contains('vue-carte')).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('.titre-vide'));
  });

  it('garde la liste affichée pendant le chargement suivant', async () => {
    configurer();
    const el = await ouvrir('/recherche?periode=mois');
    rechercher.mockReturnValue(new Subject<PageRecherche>());

    // La réponse n'arrive jamais : l'application ne devient pas stable, on ne l'attend donc pas.
    await harness.navigateByUrl('/recherche?periode=mois&type=studio', Recherche);
    harness.detectChanges();

    expect(rechercher).toHaveBeenLastCalledWith({ ...FILTRES_VIDES, type: 'studio' }, 1);

    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(3);
    expect(el.querySelector('.liste')!.getAttribute('aria-busy')).toBe('true');
  });
});
