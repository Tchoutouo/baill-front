import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, computed, LOCALE_ID, resource } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { Quartier, Ville } from './modeles';
import { ReferentielService } from './referentiel.service';

const BASE = 'http://api.test/api/v1';

/** httpResource livre sa réponse après le flush : on attend que l'app soit stable. */
function stable(): Promise<void> {
  return TestBed.inject(ApplicationRef).whenStable();
}

function quartier(slug: string, name: string, map: { x: number; y: number } | null, parent: string | null = null): Quartier {
  return {
    slug,
    name,
    aliases: [],
    map,
    parent,
    neighbors: [],
    stats: parent ? null : { mois: { count: 0, median: null }, nuit: { count: 0, median: null } },
  };
}

/**
 * Le service et son contrôleur HTTP. Les villes sont demandées dès le départ : servies ici (vides par défaut) pour que
 * l'application devienne stable ; `villes: null` les laisse en attente, pour le test qui les sert lui-même.
 */
function monter(locale = 'fr', villes: Ville[] | null = []) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE, useValue: BASE }, { provide: LOCALE_ID, useValue: locale }],
  });
  const service = TestBed.inject(ReferentielService);
  TestBed.tick();
  const ctrl = TestBed.inject(HttpTestingController);
  if (villes !== null) {
    ctrl.expectOne(`${BASE}/villes`).flush({ data: villes });
  }
  return { service, ctrl };
}

describe('ReferentielService', () => {
  it('quartiersCarteDe : quartiers de la carte seulement, triés', async () => {
    const { service, ctrl } = monter();
    const carte = service.quartiersCarteDe('yaounde');
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({
      data: [
        quartier('tsinga', 'Tsinga', { x: 40, y: 30 }),
        quartier('obili', 'Obili', null, 'melen'),
        quartier('bastos', 'Bastos', { x: 50, y: 20 }),
        quartier('etoa-meki', 'Étoa-Meki', { x: 60, y: 40 }),
      ],
    });
    await stable();
    const compare = vi.spyOn(String.prototype, 'localeCompare');
    expect(carte().map((q) => q.slug)).toEqual(['bastos', 'etoa-meki', 'tsinga']);
    // Trié sans localeCompare : son premier appel coûte 10 ms pendant l'hydratation de chaque page.
    expect(compare).not.toHaveBeenCalled();
    compare.mockRestore();
    expect(service.quartiersDe('yaounde')()).toHaveLength(4);
    expect(service.quartier('yaounde', 'obili')?.parent).toBe('melen');
    expect(service.nomQuartier('yaounde', 'etoa-meki')).toBe('Étoa-Meki');
    expect(service.nomQuartier('yaounde', 'inconnu')).toBeNull();
    expect(service.erreurQuartiers('yaounde')()).toBe(false);
  });

  it('quartiersCharges : faux tant que la liste n’est pas venue, vrai ensuite, même vide', async () => {
    const { service, ctrl } = monter();
    expect(service.quartiersCharges('garoua')()).toBe(false);
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/garoua/quartiers`).flush({ data: [] });
    await stable();
    expect(service.quartiersCharges('garoua')()).toBe(true);
    expect(service.quartiersDe('garoua')()).toEqual([]);
  });

  it('au départ, seules les villes sont demandées (le pied de page les montre partout)', () => {
    const { ctrl } = monter('fr', null);
    ctrl.expectOne(`${BASE}/villes`);
    ctrl.verify();
  });

  it('les villes se lisent dans les paramètres d’une autre ressource (NG0992 : la rangée de l’accueil, rendue par le serveur)', () => {
    const { service } = monter();
    const rangee = TestBed.runInInjectionContext(() =>
      resource({ params: () => ({ villes: service.villes().length }), loader: async ({ params }) => params.villes }),
    );
    expect(() => rangee.status()).not.toThrow();
  });

  it('une requête par ville, gardée pour la suite', async () => {
    const { service, ctrl } = monter();
    service.quartiersDe('douala');
    service.quartiersDe('douala');
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/douala/quartiers`).flush({ data: [quartier('akwa', 'Akwa', null)] });
    await stable();
    expect(service.nomQuartier('douala', 'akwa')).toBe('Akwa');
    expect(service.quartiersDe('douala')().map((q) => q.slug)).toEqual(['akwa']);
    ctrl.expectNone(`${BASE}/villes/douala/quartiers`);

    service.quartiersDe('yaounde');
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ data: [quartier('melen', 'Melen', { x: 30, y: 50 })] });
    await stable();
    expect(service.nomQuartier('yaounde', 'akwa')).toBeNull();
    expect(service.nomQuartier('douala', 'akwa')).toBe('Akwa');
  });

  it('quartiersDe se lit depuis un computed', async () => {
    const { service, ctrl } = monter();
    const noms = TestBed.runInInjectionContext(() => computed(() => service.quartiersDe('garoua')().map((q) => q.name)));
    expect(noms()).toEqual([]);
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/garoua/quartiers`).flush({ data: [quartier('yelwa', 'Yelwa', null)] });
    await stable();
    expect(noms()).toEqual(['Yelwa']);
  });

  it('villes() vient de GET /villes', async () => {
    const { service, ctrl } = monter('fr', null);
    expect(service.villes()).toEqual([]);
    TestBed.tick();
    const douala: Ville = { slug: 'douala', name: 'Douala', has_map: false, country: { code: 'CM', name: 'Cameroun' }, listings: 3 };
    ctrl.expectOne(`${BASE}/villes`).flush({ data: [douala] });
    await stable();
    expect(service.villes()).toEqual([douala]);
    expect(service.ville('douala')?.name).toBe('Douala');
    expect(service.ville('garoua')).toBeUndefined();
  });

  it('nomVille : le nom de la liste ; avant elle, Yaoundé par son nom et les autres villes par leur slug', async () => {
    const { service, ctrl } = monter('fr', null);
    expect(service.nomVille('yaounde')).toBe('Yaoundé');
    expect(service.nomVille('douala')).toBe('douala');
    TestBed.tick();
    const douala: Ville = { slug: 'douala', name: 'Douala', has_map: false, country: { code: 'CM', name: 'Cameroun' }, listings: 3 };
    ctrl.expectOne(`${BASE}/villes`).flush({ data: [douala] });
    await stable();
    expect(service.nomVille('douala')).toBe('Douala');
  });

  it('listes vides tant que rien n’est arrivé, et erreurQuartiers si l’API échoue', async () => {
    const { service, ctrl } = monter();
    expect(service.quartiersDe('yaounde')()).toEqual([]);
    expect(service.quartiersCarteDe('yaounde')()).toEqual([]);
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurQuartiers('yaounde')()).toBe(true);
    expect(service.erreurQuartiers('douala')()).toBe(false);
    expect(service.quartiersDe('yaounde')()).toEqual([]);
  });

  it('les quartiers qui ne sont pas venus se redemandent : erreurQuartiers, puis rechargerQuartiers()', async () => {
    const { service, ctrl } = monter();
    service.quartiersDe('yaounde');
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurQuartiers('yaounde')()).toBe(true);
    service.rechargerQuartiers('yaounde');
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ data: [quartier('melen', 'Melen', { x: 30, y: 50 })] });
    await stable();
    expect(service.erreurQuartiers('yaounde')()).toBe(false);
    expect(service.quartiersDe('yaounde')().map((q) => q.slug)).toEqual(['melen']);
  });

  it('erreurEquipements ne dit que la panne des équipements', async () => {
    const { service, ctrl } = monter();
    service.quartiersDe('yaounde');
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurQuartiers('yaounde')()).toBe(true);
    service.chargerEquipements();
    TestBed.tick();
    expect(service.erreurEquipements()).toBe(false);
    ctrl.expectOne(`${BASE}/equipements`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurEquipements()).toBe(true);
  });

  it('les équipements ne se chargent qu’au premier appel', async () => {
    const { service, ctrl } = monter();
    ctrl.expectNone(`${BASE}/equipements`);
    service.chargerEquipements();
    service.chargerEquipements();
    TestBed.tick();
    ctrl.expectOne(`${BASE}/equipements`).flush({ data: [{ code: 'forage', label_fr: 'Forage', label_en: 'Borehole water' }] });
    await stable();
    expect(service.equipements()).toHaveLength(1);
    expect(service.libelleEquipement('forage')).toBe('Forage');
    expect(service.libelleEquipement('piscine')).toBeNull();
  });

  it("libellé d'équipement selon la langue", async () => {
    const { service, ctrl } = monter('en');
    service.chargerEquipements();
    TestBed.tick();
    ctrl.expectOne(`${BASE}/equipements`).flush({ data: [{ code: 'forage', label_fr: 'Forage', label_en: 'Borehole water' }] });
    await stable();
    expect(service.libelleEquipement('forage')).toBe('Borehole water');
  });
});
