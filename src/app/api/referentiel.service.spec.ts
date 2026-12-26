import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { Quartier } from './modeles';
import { ReferentielService } from './referentiel.service';

const BASE = 'http://api.test/api/v1';

/** httpResource livre sa réponse après le flush : on attend que l'app soit stable. */
function stable(): Promise<void> {
  return TestBed.inject(ApplicationRef).whenStable();
}

function quartier(slug: string, name: string, map: { x: number; y: number } | null, parent: string | null = null): Quartier {
  return { slug, name, map, parent, neighbors: [], stats: parent ? null : { mois: { count: 0, median: null }, nuit: { count: 0, median: null } } };
}

function monter(locale = 'fr') {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE, useValue: BASE }, { provide: LOCALE_ID, useValue: locale }],
  });
  const service = TestBed.inject(ReferentielService);
  TestBed.tick();
  return { service, ctrl: TestBed.inject(HttpTestingController) };
}

describe('ReferentielService', () => {
  it('quartiersCarte : quartiers de la carte seulement, triés', async () => {
    const { service, ctrl } = monter();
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
    expect(service.quartiersCarte().map((q) => q.slug)).toEqual(['bastos', 'etoa-meki', 'tsinga']);
    // Trié sans localeCompare : son premier appel coûte 10 ms pendant l'hydratation de chaque page.
    expect(compare).not.toHaveBeenCalled();
    compare.mockRestore();
    expect(service.quartiers()).toHaveLength(4);
    expect(service.quartier('obili')?.parent).toBe('melen');
    expect(service.nomQuartier('etoa-meki')).toBe('Étoa-Meki');
    expect(service.nomQuartier('inconnu')).toBeNull();
    expect(service.erreurQuartiers()).toBe(false);
  });

  it('listes vides tant que rien n’est arrivé, et erreurQuartiers si l’API échoue', async () => {
    const { service, ctrl } = monter();
    expect(service.quartiers()).toEqual([]);
    expect(service.quartiersCarte()).toEqual([]);
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurQuartiers()).toBe(true);
    expect(service.quartiers()).toEqual([]);
  });

  it('les quartiers qui ne sont pas venus se redemandent : erreurQuartiers, puis rechargerQuartiers()', async () => {
    const { service, ctrl } = monter();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurQuartiers()).toBe(true);
    service.rechargerQuartiers();
    TestBed.tick();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ data: [quartier('melen', 'Melen', { x: 30, y: 50 })] });
    await stable();
    expect(service.erreurQuartiers()).toBe(false);
    expect(service.quartiers().map((q) => q.slug)).toEqual(['melen']);
  });

  it('erreurEquipements ne dit que la panne des équipements', async () => {
    const { service, ctrl } = monter();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurQuartiers()).toBe(true);
    service.chargerEquipements();
    TestBed.tick();
    expect(service.erreurEquipements()).toBe(false);
    ctrl.expectOne(`${BASE}/equipements`).flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(service.erreurEquipements()).toBe(true);
  });

  it('les équipements ne se chargent qu’au premier appel', async () => {
    const { service, ctrl } = monter();
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ data: [] });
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
    ctrl.expectOne(`${BASE}/villes/yaounde/quartiers`).flush({ data: [] });
    service.chargerEquipements();
    TestBed.tick();
    ctrl.expectOne(`${BASE}/equipements`).flush({ data: [{ code: 'forage', label_fr: 'Forage', label_en: 'Borehole water' }] });
    await stable();
    expect(service.libelleEquipement('forage')).toBe('Borehole water');
  });
});
