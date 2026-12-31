import { Location } from '@angular/common';
import { Component, LOCALE_ID, PLATFORM_ID, RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ReferentielService } from '../../api/referentiel.service';
import { ErreurApi } from '../../api/erreurs';
import { Carte, Fiche as DonneesFiche, Periode, PhotoCarte } from '../../api/modeles';
import { FavorisService } from '../../commun/favoris.service';
import { MessagesService } from '../../commun/messages.service';
import { SITE_URL } from '../../config';
import { referentielFactice } from '../../../testing/referentiel';
import { Fiche } from './fiche';

const NBSP = '\u00a0';
const FINE = '\u202f';
const CHEMIN = '/annonce/BN-2317/studio-meuble-lumineux';

@Component({ template: '' })
class Vide {}

function photo(n: number): PhotoCarte {
  return {
    color: '#8a8a8a',
    width: 1600,
    height: 1200,
    sizes: [
      { w: 1600, url: `https://cdn.test/p${n}-1600.webp` },
      { w: 400, url: `https://cdn.test/p${n}-400.webp` },
    ],
  };
}

function donnees(changes: Partial<DonneesFiche> = {}): DonneesFiche {
  return {
    reference: 'BN-2317',
    slug: 'studio-meuble-lumineux',
    title: 'Studio meublé lumineux',
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'bastos', name: 'Bastos', status: 'valide', map: { x: 300, y: 146 } },
    photo: photo(1),
    price_month: null,
    entry_total: null,
    commission: null,
    price_night: 15000,
    price_week: null,
    stay: null,
    published_at: '2027-01-05T10:00:00+01:00',
    confirmed_at: null,
    freshness_at: null,
    description: "Studio lumineux au deuxième étage d'une résidence calme.",
    landmark: 'près du rond-point Bastos',
    photos: [photo(1), photo(2)],
    equipments: [
      { code: 'wifi', label_fr: 'Wifi', label_en: 'Wifi' },
      { code: 'groupe_electrogene', label_fr: 'Groupe électrogène', label_en: 'Generator' },
    ],
    entry: null,
    stay_deposit: 10000,
    publisher_info: { kind: 'proprietaire', first_name: 'Nadine', initial: 'M', member_since: '2026-03-10' },
    ...changes,
  };
}

const DEUX_PRIX: Partial<DonneesFiche> = {
  price_month: 25000,
  entry_total: 75000,
  entry: { advance_months: 2, advance: 50000, deposit_months: 1, deposit: 25000, commission: null, total: 75000 },
};

const AGENT: Partial<DonneesFiche> = {
  publisher: 'agent',
  publisher_info: { kind: 'agent', first_name: 'Brice', initial: 'T', member_since: '2026-10-02' },
};

function carte(n: number): Carte {
  return {
    reference: `BN-${n}`,
    slug: `annonce-${n}`,
    title: `Annonce ${n}`,
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'bastos', name: 'Bastos', status: 'valide' },
    photo: null,
    price_month: null,
    entry_total: null,
    commission: null,
    price_night: 12000,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}

/** Laisse Angular rafraîchir la vue après un clic ou un événement. */
const tic = () => new Promise((r) => setTimeout(r));

/** requestIdleCallback remplacé : le travail lancé « quand le navigateur est libre » attend qu'on le lance. */
function retenirTachesLibres(): () => void {
  const enAttente: (() => void)[] = [];
  vi.stubGlobal('requestIdleCallback', (f: () => void) => enAttente.push(f));
  return () => enAttente.splice(0).forEach((f) => f());
}

/** Le texte d'un élément, les blancs du gabarit réduits ; les espaces insécables des prix restent. */
function texte(el: HTMLElement, selecteur: string): string {
  return el.querySelector(selecteur)?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';
}

function bouton(el: HTMLElement, nom: string): HTMLButtonElement {
  const b = [...el.querySelectorAll('button')].find((x) => x.textContent?.replace(/\s+/g, ' ').trim() === nom);
  if (!b) {
    throw new Error(`Pas de bouton « ${nom} »`);
  }
  return b;
}

describe('Fiche', () => {
  let ficheApi: ReturnType<typeof vi.fn<(ref: string) => Observable<DonneesFiche>>>;
  let similaires: ReturnType<typeof vi.fn<(ref: string, periode: Periode) => Observable<Carte[]>>>;
  let vue: ReturnType<typeof vi.fn<(ref: string) => Observable<void>>>;
  let init: ResponseInit;
  let harness: RouterTestingHarness;

  function configurer(
    options: { donnees?: DonneesFiche; erreur?: ErreurApi; serveur?: boolean; avecReponse?: boolean; similaires?: Carte[] } = {},
  ): void {
    ficheApi = vi.fn((_ref: string) => (options.erreur ? throwError(() => options.erreur) : of(options.donnees ?? donnees())));
    similaires = vi.fn((_ref: string, _periode: Periode) => of(options.similaires ?? []));
    vue = vi.fn((_ref: string) => of(undefined));
    init = {};
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'annonce/:ref', component: Fiche },
            { path: 'annonce/:ref/:slug', component: Fiche },
            { path: 'recherche', component: Vide },
            { path: ':ville/:quartier', component: Vide },
          ],
          withComponentInputBinding(),
        ),
        { provide: AnnoncesApi, useValue: { fiche: ficheApi, similaires, vue } },
        { provide: ReferentielService, useValue: referentielFactice() },
        { provide: SITE_URL, useValue: 'https://bailleurnet.com' },
        { provide: LOCALE_ID, useValue: 'fr' },
        ...(options.serveur ? [{ provide: PLATFORM_ID, useValue: 'server' }] : []),
        ...(options.avecReponse ? [{ provide: RESPONSE_INIT, useValue: init }] : []),
      ],
    });
  }

  async function ouvrir(url: string): Promise<HTMLElement> {
    harness ??= await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    return harness.routeNativeElement!;
  }

  async function stable(): Promise<void> {
    await tic();
    await harness.fixture.whenStable();
  }

  const adresse = () => TestBed.inject(Location).path();
  const meta = (nom: string) => TestBed.inject(Meta).getTag(`property="${nom}"`)?.content ?? TestBed.inject(Meta).getTag(`name="${nom}"`)?.content;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-08T09:00:00+01:00'));
    sessionStorage.clear();
    localStorage.clear();
    harness = undefined!;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('affiche la fiche', async () => {
    configurer();
    const el = await ouvrir(CHEMIN);
    expect(ficheApi).toHaveBeenCalledWith('BN-2317');
    expect(texte(el, 'h1')).toBe('Studio meublé lumineux');
    expect(texte(el, '.ligne-type .type')).toBe('Studio meublé');
    expect(texte(el, '.ligne-type .publie')).toBe('Publié il y a 3 jours');
    expect(texte(el, '.lieu')).toBe('Bastos, Yaoundé, près du rond-point Bastos');
    expect(el.querySelector('.lieu a')?.getAttribute('href')).toBe('/yaounde/bastos');
    expect(texte(el, '.publieur .nom')).toBe('Nadine M.');
    expect(texte(el, '.publieur .who')).toBe('Propriétaire');
    expect(texte(el, '.publieur .depuis')).toBe('Sur BailleurNet depuis 9 mois');
    expect(texte(el, '.publieur .avatar')).toBe('NM');
    expect([...el.querySelectorAll('.equipements li')].map((li) => li.textContent?.trim())).toEqual(['Wifi', 'Groupe électrogène']);
    expect(el.querySelector('.equipements li use')?.getAttribute('href')).toBe('#i-wifi');
    expect(el.querySelector('bn-galerie img')?.getAttribute('alt')).toBe('Studio meublé lumineux, photo 1 sur 2');
    expect(el.querySelector('bn-mini-carte')).not.toBeNull();
    expect(texte(el, '.adresse')).toBe("L'adresse exacte vous est donnée par le propriétaire.");
    expect(texte(el, '.rappel')).toContain("La visite est gratuite. Ne versez rien avant d'avoir visité.");
    expect(el.querySelector('.rappel button')?.textContent?.trim()).toBe("Signaler l'annonce");
    expect(texte(el, '.barre-contact .prix-barre')).toBe(`15${FINE}000${NBSP}FCFA par nuit`);
    expect(texte(el, '.barre-contact button')).toBe('Contacter');
    expect(el.querySelector('.encadre bn-vrai-prix')).not.toBeNull();
    expect(el.querySelector('.bascule')).toBeNull();
    expect(adresse()).toBe(CHEMIN);
  });

  it.each([
    ['2027-01-01', 'Nouveau sur BailleurNet'],
    ['2026-12-01', 'Sur BailleurNet depuis 1 mois'],
    ['2024-12-01', 'Sur BailleurNet depuis 2 ans'],
  ])('membre depuis le %s : « %s »', async (depuis, attendu) => {
    configurer({ donnees: donnees({ publisher_info: { kind: 'proprietaire', first_name: 'Nadine', initial: 'M', member_since: depuis } }) });
    expect(texte(await ouvrir(CHEMIN), '.publieur .depuis')).toBe(attendu);
  });

  it("bascule mois et nuit quand l'annonce a les deux prix", async () => {
    configurer({ donnees: donnees(DEUX_PRIX) });
    const el = await ouvrir(CHEMIN);
    const mois = bouton(el, 'Au mois');
    const nuit = bouton(el, 'À la nuit');
    expect([mois.getAttribute('aria-pressed'), nuit.getAttribute('aria-pressed')]).toEqual(['true', 'false']);
    expect(texte(el, 'bn-vrai-prix')).toContain('Loyer');
    expect(texte(el, '.barre-contact')).toContain('par mois');
    expect(similaires).toHaveBeenLastCalledWith('BN-2317', 'mois');

    nuit.click();
    await stable();
    expect([mois.getAttribute('aria-pressed'), nuit.getAttribute('aria-pressed')]).toEqual(['false', 'true']);
    expect(el.querySelector('bn-vrai-prix .prix-nuit')).not.toBeNull();
    expect(texte(el, '.barre-contact')).toContain('par nuit');
    expect(adresse()).toBe(`${CHEMIN}?periode=nuit`);
    expect(similaires).toHaveBeenLastCalledWith('BN-2317', 'nuit');
    expect(ficheApi).toHaveBeenCalledTimes(1);
  });

  it("l'adresse peut ouvrir la fiche à la nuit ; une annonce au seul prix au mois l'ignore", async () => {
    configurer({ donnees: donnees(DEUX_PRIX) });
    let el = await ouvrir(`${CHEMIN}?periode=nuit`);
    expect(bouton(el, 'À la nuit').getAttribute('aria-pressed')).toBe('true');

    TestBed.resetTestingModule();
    harness = undefined!;
    configurer({ donnees: donnees({ ...DEUX_PRIX, price_night: null, stay_deposit: null }) });
    el = await ouvrir(`${CHEMIN}?periode=nuit`);
    expect(el.querySelector('.bascule')).toBeNull();
    expect(texte(el, 'bn-vrai-prix')).toContain('Loyer');
    expect(adresse()).toBe(CHEMIN);
  });

  it('404 : la page introuvable', async () => {
    configurer({ erreur: new ErreurApi(404, 'introuvable', 'Annonce introuvable.'), avecReponse: true });
    const el = await ouvrir('/annonce/BN-99999');
    expect(texte(el, 'h1')).toBe("Cette page n'existe pas");
    expect(init.status).toBe(404);
  });

  it('trop de demandes à l’API (429) : 503 avec Retry-After, jamais la page d’erreur en 200', async () => {
    configurer({ avecReponse: true });
    ficheApi.mockReturnValueOnce(throwError(() => new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.', {}, 30)));
    await ouvrir(CHEMIN);
    expect(init.status).toBe(503);
    expect(new Headers(init.headers).get('Retry-After')).toBe('30');
  });

  it('API arrêtée : 503 et Réessayer, jamais 404', async () => {
    configurer({ avecReponse: true });
    ficheApi.mockReturnValueOnce(throwError(() => new ErreurApi(0, 'delai', "L'API n'a pas répondu à temps.")));
    const el = await ouvrir(CHEMIN);
    expect(texte(el, '.panne')).toContain("Cette annonce ne peut pas s'afficher pour l'instant. Réessayez dans un moment.");
    expect(el.textContent).not.toContain("Cette page n'existe pas");
    expect(init.status).toBe(503);

    bouton(el, 'Réessayer').click();
    await stable();
    expect(ficheApi).toHaveBeenCalledTimes(2);
    expect(texte(el, 'h1')).toBe('Studio meublé lumineux');
  });

  it('une vue par session', async () => {
    const libre = retenirTachesLibres();
    configurer();
    await ouvrir(CHEMIN);
    libre();
    expect(vue).toHaveBeenCalledTimes(1);
    expect(vue).toHaveBeenCalledWith('BN-2317');
    expect(JSON.parse(sessionStorage.getItem('bn.vues') ?? 'null')).toEqual(['BN-2317']);

    // Une seconde fiche créée dans la même session : la vue est déjà comptée.
    await ouvrir('/annonce/bn-2317');
    libre();
    expect(vue).toHaveBeenCalledTimes(1);
  });

  it("la copie hors connexion et le compteur de vues attendent que le navigateur soit libre : ils sortent de l'hydratation", async () => {
    const libre = retenirTachesLibres();
    configurer();
    await ouvrir(CHEMIN);
    expect(vue).not.toHaveBeenCalled();
    expect(localStorage.getItem('bn.hors-ligne')).toBeNull();

    libre();
    expect(vue).toHaveBeenCalledExactlyOnceWith('BN-2317');
    expect((JSON.parse(localStorage.getItem('bn.hors-ligne') ?? '[]') as DonneesFiche[]).map((f) => f.reference)).toEqual(['BN-2317']);
  });

  it('aucune vue comptée sur le serveur', async () => {
    configurer({ serveur: true });
    const el = await ouvrir(CHEMIN);
    expect(texte(el, 'h1')).toBe('Studio meublé lumineux');
    expect(vue).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('bn.vues')).toBeNull();
  });

  it('une erreur du compteur de vues est ignorée', async () => {
    configurer();
    const libre = retenirTachesLibres();
    vue.mockReturnValue(throwError(() => new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.')));
    const el = await ouvrir(CHEMIN);
    libre();
    await stable();
    expect(vue).toHaveBeenCalledTimes(1);
    expect(texte(el, 'h1')).toBe('Studio meublé lumineux');
  });

  it('référence en minuscules et ancien slug', async () => {
    configurer();
    const el = await ouvrir('/annonce/bn-2317/ancien?utm_source=whatsapp');
    expect(ficheApi).toHaveBeenCalledWith('BN-2317');
    expect(texte(el, 'h1')).toBe('Studio meublé lumineux');
    expect(adresse()).toBe(`${CHEMIN}?utm_source=whatsapp`);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`https://bailleurnet.com${CHEMIN}`);
    expect(TestBed.inject(Title).getTitle()).toBe('Studio meublé lumineux | BailleurNet');
    expect(meta('description')).toBe(`Studio à Bastos, 15${FINE}000${NBSP}FCFA par nuit. Publié par le propriétaire sur BailleurNet.`);
    expect(meta('og:image')).toBe('https://cdn.test/p1-1600.webp');
    expect(meta('og:type')).toBe('article');
  });

  it("adresse donnée par l'agent", async () => {
    configurer({ donnees: donnees({ ...AGENT, ...DEUX_PRIX }) });
    const el = await ouvrir(CHEMIN);
    expect(texte(el, '.adresse')).toBe("L'adresse exacte vous est donnée par l'agent.");
    expect(texte(el, '.publieur .who')).toBe('Agent');
    expect(texte(el, '.publieur .nom')).toBe('Brice T.');
    expect(meta('description')).toBe(`Studio à Bastos, 25${FINE}000${NBSP}FCFA par mois. Publié par l'agent sur BailleurNet.`);
  });

  it('à Douala, quartier de la liste : le nom mène à sa page, sans mini-carte (Douala n’a pas de carte), liens avec la ville', async () => {
    configurer({
      donnees: donnees({ ville: { slug: 'douala', name: 'Douala' }, quartier: { slug: 'akwa', name: 'Akwa', status: 'valide', map: { x: 10, y: 20 } } }),
      similaires: [carte(7)],
    });
    const el = await ouvrir(CHEMIN);
    expect(texte(el, '.lieu')).toBe('Akwa, Douala, près du rond-point Bastos');
    expect(el.querySelector('.lieu a')?.getAttribute('href')).toBe('/douala/akwa');
    expect(el.querySelector('bn-mini-carte')).toBeNull();
    expect(el.querySelector('a.retour')?.getAttribute('href')).toBe('/recherche?ville=douala&periode=nuit&quartier=akwa');
    expect(el.querySelector('bn-rangee .tout-voir')?.getAttribute('href')).toBe('/recherche?ville=douala&periode=nuit&quartier=akwa');
  });

  it('quartier proposé : son nom en texte, sans lien, sans mini-carte ; les liens vers la recherche sans quartier', async () => {
    configurer({
      donnees: donnees({ ville: { slug: 'douala', name: 'Douala' }, quartier: { slug: 'bonamoussadi', name: 'Bonamoussadi', status: 'propose', map: null } }),
      similaires: [carte(7)],
    });
    const el = await ouvrir(CHEMIN);
    expect(texte(el, '.lieu')).toBe('Bonamoussadi, Douala, près du rond-point Bastos');
    expect(el.querySelector('.lieu a')).toBeNull();
    expect(el.querySelector('bn-mini-carte')).toBeNull();
    expect(el.querySelector('a.retour')?.getAttribute('href')).toBe('/recherche?ville=douala&periode=nuit');
    expect(el.querySelector('bn-rangee .tout-voir')?.getAttribute('href')).toBe('/recherche?ville=douala&periode=nuit');
    // Le vrai prix est celui de l'annonce (loyer, entrée), pas un chiffre du quartier : il reste.
    expect(el.querySelector('.encadre bn-vrai-prix')).not.toBeNull();
  });

  it('sans position sur la carte : pas de mini-carte', async () => {
    configurer({ donnees: donnees({ quartier: { slug: 'nkolbisson', name: 'Nkolbisson', status: 'valide', map: null } }) });
    const el = await ouvrir(CHEMIN);
    expect(el.querySelector('bn-mini-carte')).toBeNull();
    expect(texte(el, '.adresse')).toBe("L'adresse exacte vous est donnée par le propriétaire.");
  });

  it("les dates de l'adresse donnent le total ; les changer met l'adresse à jour sans recharger la fiche", async () => {
    configurer();
    const el = await ouvrir(`${CHEMIN}?arrivee=2027-01-08&depart=2027-01-11`);
    expect(texte(el, 'bn-vrai-prix')).toContain('3 nuits');
    const depart = [...el.querySelectorAll('bn-vrai-prix label')].find((l) => l.textContent?.includes('Départ'))!.querySelector('input')!;
    depart.value = '2027-01-12';
    depart.dispatchEvent(new Event('change'));
    await stable();
    expect(texte(el, 'bn-vrai-prix')).toContain('4 nuits');
    expect(adresse()).toBe(`${CHEMIN}?arrivee=2027-01-08&depart=2027-01-12`);
    expect(ficheApi).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['2027-01-11', '2027-01-08'],
    ['2027-01-08', '2027-05-01'],
    ['2027-02-30', '2027-03-02'],
    ['demain', '2027-01-11'],
  ])("des dates d'adresse inutilisables (%s → %s) sont ignorées, comme dans la recherche", async (arrivee, depart) => {
    configurer();
    const el = await ouvrir(`${CHEMIN}?arrivee=${arrivee}&depart=${depart}`);
    expect(texte(el, 'bn-vrai-prix .aide')).toBe('Choisissez vos dates pour voir le total.');
    expect(adresse()).toBe(CHEMIN);
  });

  it("le cœur enregistre l'annonce", async () => {
    configurer();
    const el = await ouvrir(CHEMIN);
    const coeur = bouton(el, 'Enregistrer');
    expect(coeur.getAttribute('aria-pressed')).toBe('false');
    coeur.click();
    await stable();
    expect(coeur.getAttribute('aria-pressed')).toBe('true');
    expect(TestBed.inject(FavorisService).estFavori('BN-2317')).toBe(true);
  });

  it('Partager : le partage du téléphone, sinon le lien copié', async () => {
    configurer();
    const el = await ouvrir(CHEMIN);
    const ecrire = vi.fn((_texte: string) => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: ecrire }, configurable: true });
    bouton(el, 'Partager').click();
    await stable();
    expect(ecrire).toHaveBeenCalledWith(`https://bailleurnet.com${CHEMIN}`);
    expect(TestBed.inject(MessagesService).messages().map((m) => m.texte)).toEqual(['Lien copié']);

    const partager = vi.fn((_donnees: ShareData) => Promise.resolve());
    Object.defineProperty(navigator, 'share', { value: partager, configurable: true });
    bouton(el, 'Partager').click();
    await stable();
    expect(partager).toHaveBeenCalledWith({ title: 'Studio meublé lumineux', url: `https://bailleurnet.com${CHEMIN}` });
    expect(ecrire).toHaveBeenCalledTimes(1);
  });

  it('Contacter et Signaler ouvrent leur panneau', async () => {
    configurer();
    const el = await ouvrir(CHEMIN);
    const [contact, signalement] = [...el.querySelectorAll('dialog')];
    expect(contact.open).toBe(false);
    expect(el.querySelector('bn-contact')).toBeNull();

    bouton(el, 'Contacter').click();
    await stable();
    expect(contact.open).toBe(true);
    expect(contact.querySelector('h2')?.textContent?.trim()).toBe('Contacter Nadine');
    expect(contact.querySelector('bn-contact textarea')).not.toBeNull();
    contact.querySelector<HTMLButtonElement>('button[aria-label="Fermer"]')!.click();
    await stable();
    expect(el.querySelector('bn-contact')).toBeNull();

    bouton(el, "Signaler l'annonce").click();
    await stable();
    expect(signalement.open).toBe(true);
    expect(signalement.querySelector('h2')?.textContent?.trim()).toBe("Signaler l'annonce");
    expect(signalement.querySelector('bn-signalement form')).not.toBeNull();
  });

  it('annonces similaires : une seule suffit, « Tout voir » mène au quartier', async () => {
    configurer({ similaires: [carte(7)] });
    const el = await ouvrir(CHEMIN);
    expect(texte(el, 'bn-rangee h2')).toBe('Annonces similaires');
    expect(el.querySelectorAll('bn-rangee bn-carte-annonce').length).toBe(1);
    expect(el.querySelector('bn-rangee .tout-voir')?.getAttribute('href')).toBe('/recherche?periode=nuit&quartier=bastos');
  });

  it('description longue : repliée, « Lire la suite », puis « Réduire »', async () => {
    configurer({ donnees: donnees({ description: 'Une cour calme. '.repeat(25) }) });
    const el = await ouvrir(CHEMIN);
    const description = el.querySelector('.description')!;
    const lire = bouton(el, 'Lire la suite');
    expect(description.classList.contains('repliee')).toBe(true);
    expect(lire.getAttribute('aria-expanded')).toBe('false');
    expect(lire.getAttribute('aria-controls')).toBe(description.id);
    lire.click();
    await stable();
    expect(description.classList.contains('repliee')).toBe(false);
    expect(lire.textContent?.trim()).toBe('Réduire');
    expect(lire.getAttribute('aria-expanded')).toBe('true');
  });

  it('description courte : pas de bouton', async () => {
    configurer();
    const el = await ouvrir(CHEMIN);
    expect(el.querySelector('.description')?.classList.contains('repliee')).toBe(false);
    expect([...el.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Lire la suite')).toBe(false);
  });

  it('Retour : les résultats du quartier si la fiche est ouverte directement, sinon la page précédente', async () => {
    configurer();
    let el = await ouvrir(CHEMIN);
    expect(el.querySelector('a.retour')?.getAttribute('href')).toBe('/recherche?periode=nuit&quartier=bastos');
    expect(texte(el, 'a.retour')).toBe('Retour');

    TestBed.resetTestingModule();
    harness = undefined!;
    configurer();
    await ouvrir('/recherche?periode=nuit');
    el = await ouvrir(CHEMIN);
    const back = vi.spyOn(TestBed.inject(Location), 'back');
    el.querySelector<HTMLAnchorElement>('a.retour')!.click();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('chaque fiche chargée est gardée pour la consulter hors connexion', async () => {
    const libre = retenirTachesLibres();
    configurer();
    await ouvrir(CHEMIN);
    libre();
    const gardees = JSON.parse(localStorage.getItem('bn.hors-ligne') ?? '[]') as DonneesFiche[];
    expect(gardees.map((f) => f.reference)).toEqual(['BN-2317']);
    expect(gardees[0].description).toBe("Studio lumineux au deuxième étage d'une résidence calme.");
  });

  it('hors connexion : la fiche gardée', async () => {
    localStorage.setItem('bn.hors-ligne', JSON.stringify([donnees()]));
    configurer({ erreur: new ErreurApi(0, 'reseau', "L'API est injoignable.") });
    const el = await ouvrir('/annonce/BN-2317');
    expect(texte(el, 'h1')).toBe('Studio meublé lumineux');
    expect(texte(el, '.copie')).toBe(`Vous êtes hors connexion${NBSP}: voici l'annonce telle que vous l'avez vue. Pour contacter, il faut une connexion.`);
    expect(el.querySelector('.copie')?.getAttribute('role')).toBe('status');
    expect(el.querySelector('.panne')).toBeNull();
    // Rien n'est compté ni regardé de nouveau pour une copie.
    expect(vue).not.toHaveBeenCalled();
    expect(JSON.parse(sessionStorage.getItem('bn.vues') ?? '[]')).toEqual([]);
  });

  it('annonce retirée : la page introuvable, même avec une copie gardée', async () => {
    localStorage.setItem('bn.hors-ligne', JSON.stringify([donnees()]));
    configurer({ erreur: new ErreurApi(404, 'introuvable', 'Annonce introuvable.') });
    const el = await ouvrir(CHEMIN);
    expect(texte(el, 'h1')).toBe("Cette page n'existe pas");
    expect(el.querySelector('.copie')).toBeNull();
  });

  it('sur le serveur : jamais de copie, la panne et un 503', async () => {
    localStorage.setItem('bn.hors-ligne', JSON.stringify([donnees()]));
    configurer({ serveur: true, avecReponse: true, erreur: new ErreurApi(0, 'delai', "L'API n'a pas répondu à temps.") });
    const el = await ouvrir(CHEMIN);
    expect(el.querySelector('.panne')).not.toBeNull();
    expect(el.querySelector('.copie')).toBeNull();
    expect(init.status).toBe(503);
  });
});
