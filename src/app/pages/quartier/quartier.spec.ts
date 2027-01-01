import { Component, LOCALE_ID, RESPONSE_INIT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ErreurApi } from '../../api/erreurs';
import { Carte, Filtres, PageRecherche, Quartier } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { SITE_URL } from '../../config';
import { FILTRES_VIDES } from '../../regles/filtres-url';
import { villeQuartierMatcher } from '../../regles/villes';
import { QuartierPage } from './quartier';

@Component({ template: '' })
class Vide {}

function carte(n: number): Carte {
  return {
    reference: `BN-${n}`,
    slug: `annonce-${n}`,
    title: `Annonce ${n}`,
    type: 'chambre',
    furnished: false,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'melen', name: 'Melen', status: 'valide' },
    photo: null,
    price_month: 30000,
    entry_total: 90000,
    commission: null,
    price_night: null,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}

function melen(champs: Partial<Quartier> = {}): Quartier {
  return {
    slug: 'melen',
    name: 'Melen',
    aliases: [],
    map: { x: 180, y: 304 },
    parent: null,
    neighbors: [
      { slug: 'ngoa-ekelle', name: 'Ngoa-Ekellé' },
      { slug: 'tsinga', name: 'Tsinga' },
    ],
    stats: { mois: { count: 14, median: 38000 }, nuit: { count: 2, median: null } },
    ...champs,
  };
}

const akwa: Quartier = {
  slug: 'akwa',
  name: 'Akwa',
  aliases: [],
  map: null,
  parent: null,
  neighbors: [{ slug: 'bonapriso', name: 'Bonapriso' }],
  stats: { mois: { count: 3, median: null }, nuit: { count: 0, median: null } },
};

const obili: Quartier = { slug: 'obili', name: 'Obili', aliases: [], map: null, parent: 'melen', neighbors: [{ slug: 'ngoa-ekelle', name: 'Ngoa-Ekellé' }], stats: null };

function resultats(cartes: Carte[], meta: Partial<PageRecherche['meta']> = {}): PageRecherche {
  return {
    data: cartes,
    meta: { current_page: 1, last_page: 1, per_page: 20, total: cartes.length, tabs: { mois: 14, nuit: 2 }, neighbors: null, without_filter: null, ...meta },
  };
}

const PANNE = "Ce quartier ne peut pas s'afficher pour l'instant. Réessayez dans un moment.";

/** Laisse Angular rafraîchir la vue après un clic. */
const tic = () => new Promise((r) => setTimeout(r));

/** Le texte d'un élément, espaces ordinaires regroupés ; les espaces insécables restent. */
const texte = (el: Element | null | undefined) => el?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';

describe('QuartierPage', () => {
  let quartierApi: ReturnType<typeof vi.fn<(ville: string, slug: string) => Observable<Quartier>>>;
  let rechercher: ReturnType<typeof vi.fn<(f: Filtres, page: number) => Observable<PageRecherche>>>;
  let init: ResponseInit;
  let harness: RouterTestingHarness | undefined;

  function configurer(
    options: {
      quartiers?: Record<string, Quartier>;
      erreur?: ErreurApi;
      resultats?: PageRecherche;
      erreurRecherche?: ErreurApi;
      noms?: Record<string, string>;
    } = {},
  ): void {
    const quartiers = options.quartiers ?? { melen: melen() };
    quartierApi = vi.fn((ville: string, slug: string) => {
      if (options.erreur) {
        return throwError(() => options.erreur);
      }
      // Les quartiers de Yaoundé par leur slug, ceux des autres villes par « ville/slug ».
      const q = quartiers[ville === 'yaounde' ? slug : `${ville}/${slug}`];
      return q ? of(q) : throwError(() => new ErreurApi(404, null, 'Quartier introuvable.'));
    });
    rechercher = vi.fn((_f: Filtres, _page: number) =>
      options.erreurRecherche ? throwError(() => options.erreurRecherche) : of(options.resultats ?? resultats([carte(1), carte(2)])),
    );
    init = {};
    const noms = options.noms ?? { melen: 'Melen' };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { matcher: villeQuartierMatcher, component: QuartierPage },
            { path: 'recherche', component: Vide },
          ],
          withComponentInputBinding(),
        ),
        { provide: AnnoncesApi, useValue: { quartier: quartierApi, rechercher } },
        {
          provide: ReferentielService,
          useValue: {
            nomQuartier: (_ville: string, slug: string) => noms[slug] ?? null,
            nomVille: (slug: string) => ({ yaounde: 'Yaoundé', douala: 'Douala' })[slug] ?? slug,
            // Lue par VilleChoisie, pour le lien « Voir les annonces » de la page introuvable.
            villes: signal([]),
          },
        },
        { provide: SITE_URL, useValue: 'https://bailleurnet.com' },
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: RESPONSE_INIT, useValue: init },
      ],
    });
  }

  async function ouvrir(url: string): Promise<HTMLElement> {
    harness ??= await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    return harness.routeNativeElement!;
  }

  async function cliquer(bouton: HTMLButtonElement): Promise<void> {
    bouton.click();
    await tic();
    await harness!.fixture.whenStable();
  }

  afterEach(() => (harness = undefined));

  it('titre, texte et annonces du quartier', async () => {
    configurer();
    const el = await ouvrir('/yaounde/melen');
    expect(quartierApi).toHaveBeenCalledWith('yaounde', 'melen');
    expect(texte(el.querySelector('h1'))).toBe('Logements à louer à Melen, Yaoundé');
    const intro = texte(el.querySelector('.intro'));
    expect(intro).toContain('Chambres, studios, appartements et meublés à louer à Melen.');
    expect(intro).toContain("14 annonces au mois et 2 à la nuit pour l'instant.");
    expect(intro).toContain('Loyer médian\u00a0: 38\u202f000\u00a0FCFA par mois.');
    expect(intro).toContain('Les annonces sont relues par notre équipe, et la visite est toujours gratuite.');
    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, periode: 'mois', quartier: ['melen'] }, 1);
    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(2);
  });

  it('onglets, lien vers la recherche et quartiers voisins', async () => {
    configurer();
    const el = await ouvrir('/yaounde/melen');
    expect([...el.querySelectorAll('.onglets a')].map((a) => [texte(a), a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([
      ['Au mois 14', '/yaounde/melen', 'page'],
      ['À la nuit 2', '/yaounde/melen?periode=nuit', null],
    ]);
    const chercher = el.querySelector('.chercher');
    expect(texte(chercher)).toBe("Chercher à Melen avec d'autres critères");
    expect(chercher?.getAttribute('href')).toBe('/recherche?periode=mois&quartier=melen');
    expect(texte(el.querySelector('.voisins h2'))).toBe('Quartiers voisins');
    expect([...el.querySelectorAll('.voisins a')].map((a) => [texte(a), a.getAttribute('href')])).toEqual([
      ['Ngoa-Ekellé', '/yaounde/ngoa-ekelle'],
      ['Tsinga', '/yaounde/tsinga'],
    ]);
  });

  it('à la nuit, page 2', async () => {
    configurer({ resultats: resultats([carte(1)], { current_page: 2, last_page: 3, total: 41 }) });
    const el = await ouvrir('/yaounde/melen?periode=nuit&page=2');
    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, periode: 'nuit', quartier: ['melen'] }, 2);
    expect(el.querySelector('.onglets a[aria-current="page"]')?.getAttribute('href')).toBe('/yaounde/melen?periode=nuit');
    expect(el.querySelector('.chercher')?.getAttribute('href')).toBe('/recherche?periode=nuit&quartier=melen');
    expect(texte(el.querySelector('bn-pagination .position'))).toBe('Page 2 sur 3');
  });

  it('période ou page bricolée : au mois, page 1', async () => {
    configurer();
    await ouvrir('/yaounde/melen?periode=semaine&page=2.5');
    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, periode: 'mois', quartier: ['melen'] }, 1);
  });

  it('quartier rattaché', async () => {
    configurer({ quartiers: { obili } });
    const el = await ouvrir('/yaounde/obili');
    const intro = texte(el.querySelector('.intro'));
    expect(intro).toContain('Chambres, studios, appartements et meublés à louer à Obili.');
    expect(intro).toContain('Ce quartier est compté avec Melen sur la carte.');
    expect(intro).not.toContain("pour l'instant");
    expect(el.querySelector('.intro a')?.getAttribute('href')).toBe('/yaounde/melen');
    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, periode: 'mois', quartier: ['obili'] }, 1);
  });

  it('quartier rattaché : le nom du parent vient aussi des voisins', async () => {
    configurer({ quartiers: { obili: { ...obili, neighbors: [{ slug: 'melen', name: 'Melen' }] } }, noms: {} });
    const el = await ouvrir('/yaounde/obili');
    expect(texte(el.querySelector('.intro'))).toContain('Ce quartier est compté avec Melen sur la carte.');
  });

  it('aucune annonce, et des nombres à zéro', async () => {
    configurer({
      quartiers: { melen: melen({ stats: { mois: { count: 0, median: null }, nuit: { count: 0, median: null } } }) },
      resultats: resultats([], { tabs: { mois: 0, nuit: 0 } }),
    });
    const el = await ouvrir('/yaounde/melen');
    const intro = texte(el.querySelector('.intro'));
    expect(intro).toContain("Aucune annonce au mois et aucune à la nuit pour l'instant.");
    expect(intro).not.toContain('Loyer médian');
    expect(texte(el.querySelector('.vide'))).toBe("Pas encore d'annonce au mois à Melen.");
    expect(el.querySelector('bn-carte-annonce')).toBeNull();
  });

  it('à la nuit sans annonce', async () => {
    configurer({ resultats: resultats([], { tabs: { mois: 14, nuit: 0 } }) });
    const el = await ouvrir('/yaounde/melen?periode=nuit');
    expect(texte(el.querySelector('.vide'))).toBe("Pas encore d'annonce à la nuit à Melen.");
  });

  it('les nombres au singulier', async () => {
    configurer({ quartiers: { melen: melen({ stats: { mois: { count: 1, median: null }, nuit: { count: 1, median: null } } }) } });
    const el = await ouvrir('/yaounde/melen');
    expect(texte(el.querySelector('.intro'))).toContain("1 annonce au mois et 1 à la nuit pour l'instant.");
  });

  it('quartier inconnu : 404', async () => {
    configurer();
    const el = await ouvrir('/yaounde/nulle-part');
    expect(texte(el.querySelector('h1'))).toBe("Cette page n'existe pas");
    expect(init.status).toBe(404);
    expect(rechercher).not.toHaveBeenCalled();
  });

  it('trop de demandes à l’API (429) : 503 avec Retry-After, jamais la page d’erreur en 200', async () => {
    configurer({ erreur: new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.', {}, 30) });
    await ouvrir('/yaounde/melen');
    expect(init.status).toBe(503);
    expect(new Headers(init.headers).get('Retry-After')).toBe('30');
  });

  it('API arrêtée : 503, puis Réessayer', async () => {
    configurer({ erreur: new ErreurApi(0, 'reseau', "L'API est injoignable.") });
    const el = await ouvrir('/yaounde/melen');
    expect(texte(el.querySelector('.panne p'))).toBe(PANNE);
    expect(init.status).toBe(503);
    await cliquer(el.querySelector<HTMLButtonElement>('.panne button')!);
    expect(quartierApi).toHaveBeenCalledTimes(2);
  });

  it('annonces en panne : le quartier reste affiché, 503, puis Réessayer', async () => {
    configurer({ erreurRecherche: new ErreurApi(503, null, 'Service indisponible.') });
    const el = await ouvrir('/yaounde/melen');
    expect(texte(el.querySelector('h1'))).toBe('Logements à louer à Melen, Yaoundé');
    expect(texte(el.querySelector('.panne p'))).toBe("Les annonces ne peuvent pas s'afficher pour l'instant. Vérifiez votre connexion, puis réessayez.");
    expect(init.status).toBe(503);
    await cliquer(el.querySelector<HTMLButtonElement>('.panne button')!);
    expect(rechercher).toHaveBeenCalledTimes(2);
  });

  it("passe d'un quartier voisin à l'autre", async () => {
    configurer({ quartiers: { melen: melen(), tsinga: melen({ slug: 'tsinga', name: 'Tsinga' }) } });
    await ouvrir('/yaounde/melen');
    const el = await ouvrir('/yaounde/tsinga');
    expect(texte(el.querySelector('h1'))).toBe('Logements à louer à Tsinga, Yaoundé');
    expect(rechercher).toHaveBeenLastCalledWith({ ...FILTRES_VIDES, periode: 'mois', quartier: ['tsinga'] }, 1);
  });

  it('/douala/akwa : le quartier et les annonces de Douala, ses liens, son titre et sa canonical', async () => {
    configurer({ quartiers: { 'douala/akwa': akwa } });
    const el = await ouvrir('/douala/akwa');

    expect(quartierApi).toHaveBeenCalledWith('douala', 'akwa');
    expect(texte(el.querySelector('h1'))).toBe('Logements à louer à Akwa, Douala');
    expect(rechercher).toHaveBeenCalledWith({ ...FILTRES_VIDES, ville: 'douala', quartier: ['akwa'] }, 1);
    expect(el.querySelectorAll('.onglets a')[1].getAttribute('href')).toBe('/douala/akwa?periode=nuit');
    expect(el.querySelector('.chercher')?.getAttribute('href')).toBe('/recherche?ville=douala&periode=mois&quartier=akwa');
    expect([...el.querySelectorAll('.voisins a')].map((a) => a.getAttribute('href'))).toEqual(['/douala/bonapriso']);
    expect(TestBed.inject(Title).getTitle()).toBe('Logements à louer à Akwa, Douala | BailleurNet');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://bailleurnet.com/douala/akwa');
  });

  it('un quartier sans voisins : pas de section des voisins', async () => {
    configurer({ quartiers: { 'douala/akwa': { ...akwa, neighbors: [] } } });
    const el = await ouvrir('/douala/akwa');
    expect(texte(el.querySelector('h1'))).toBe('Logements à louer à Akwa, Douala');
    expect(el.querySelector('.voisins')).toBeNull();
  });

  it('un quartier inconnu dans une autre ville : 404', async () => {
    configurer();
    const el = await ouvrir('/douala/inconnu');
    expect(quartierApi).toHaveBeenCalledWith('douala', 'inconnu');
    expect(texte(el.querySelector('h1'))).toBe("Cette page n'existe pas");
    expect(init.status).toBe(404);
  });

  it('indexée, avec sa canonical', async () => {
    configurer();
    await ouvrir('/yaounde/melen');
    const meta = TestBed.inject(Meta);
    expect(TestBed.inject(Title).getTitle()).toBe('Logements à louer à Melen, Yaoundé | BailleurNet');
    expect(meta.getTag('name="description"')?.content).toBe("Chambres, studios, appartements et meublés à louer à Melen. 14 annonces au mois et 2 à la nuit pour l'instant.");
    expect(meta.getTag('name="robots"')).toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://bailleurnet.com/yaounde/melen');
  });
});
