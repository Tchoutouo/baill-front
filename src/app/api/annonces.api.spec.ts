import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE } from '../config';
import { AnnoncesApi } from './annonces.api';
import { Filtres } from './modeles';

const BASE = 'http://api.test/api/v1';

function monter() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE, useValue: BASE }] });
  return { api: TestBed.inject(AnnoncesApi), ctrl: TestBed.inject(HttpTestingController) };
}

const vides: Filtres = { ville: 'yaounde', periode: 'mois', type: null, meuble: null, quartier: [], min: null, max: null, equipements: [], arrivee: null, depart: null };

describe('AnnoncesApi', () => {
  it("n'envoie que les filtres remplis", () => {
    const { api, ctrl } = monter();
    const f: Filtres = { ...vides, type: 'chambre', meuble: true, quartier: ['melen', 'obili'], max: 40000, equipements: ['forage'] };
    api.rechercher(f, 2).subscribe();
    const requete = ctrl.expectOne((r) => r.url === `${BASE}/annonces`);
    expect(requete.request.method).toBe('GET');
    expect(requete.request.urlWithParams).toBe(
      `${BASE}/annonces?periode=mois&type=chambre&meuble=1&quartier=melen,obili&max=40000&equipements=forage&page=2&par_page=20`,
    );
  });

  it('meuble à false part en 0, et les dates quand elles sont là', () => {
    const { api, ctrl } = monter();
    api.rechercher({ ...vides, periode: 'nuit', meuble: false, min: 0, arrivee: '2027-01-10', depart: '2027-01-12' }, 1, 50).subscribe();
    const requete = ctrl.expectOne((r) => r.url === `${BASE}/annonces`);
    expect(requete.request.urlWithParams).toBe(`${BASE}/annonces?periode=nuit&meuble=0&min=0&arrivee=2027-01-10&depart=2027-01-12&page=1&par_page=50`);
  });

  it('la ville part hors de Yaoundé seulement', () => {
    const { api, ctrl } = monter();
    api.rechercher({ ...vides, ville: 'douala' }, 1).subscribe();
    expect(ctrl.expectOne((r) => r.url === `${BASE}/annonces`).request.urlWithParams).toBe(`${BASE}/annonces?ville=douala&periode=mois&page=1&par_page=20`);
    api.rechercher({ ...vides, ville: 'yaounde' }, 1).subscribe();
    expect(ctrl.expectOne((r) => r.url === `${BASE}/annonces`).request.urlWithParams).toBe(`${BASE}/annonces?periode=mois&page=1&par_page=20`);
  });

  it('quartier : GET /villes/yaounde/quartiers/{slug}', () => {
    const { api, ctrl } = monter();
    let nom = '';
    api.quartier('yaounde', 'ngoa-ekelle').subscribe((q) => (nom = q.name));
    const requete = ctrl.expectOne(`${BASE}/villes/yaounde/quartiers/ngoa-ekelle`);
    expect(requete.request.method).toBe('GET');
    requete.flush({ slug: 'ngoa-ekelle', name: 'Ngoa-Ekellé', map: null, parent: null, neighbors: [], stats: null });
    expect(nom).toBe('Ngoa-Ekellé');
  });

  it('lot vide : aucun appel', () => {
    const { api, ctrl } = monter();
    let resultat: unknown;
    api.lot([]).subscribe((r) => (resultat = r));
    ctrl.verify();
    expect(resultat).toEqual([]);
  });

  it('lot : 50 références au plus, jointes par des virgules', () => {
    const { api, ctrl } = monter();
    const refs = Array.from({ length: 60 }, (_, i) => `BN-${1000 + i}`);
    let resultat: unknown;
    api.lot(refs).subscribe((r) => (resultat = r));
    const requete = ctrl.expectOne((r) => r.url === `${BASE}/annonces/lot`);
    expect(requete.request.params.get('refs')?.split(',')).toEqual(refs.slice(0, 50));
    requete.flush({ data: [] });
    expect(resultat).toEqual([]);
  });

  it('fiche avec ou sans dates, similaires, vue, contact et signalement', () => {
    const { api, ctrl } = monter();
    api.fiche('BN-1234').subscribe();
    expect(ctrl.expectOne(`${BASE}/annonces/BN-1234`).request.method).toBe('GET');
    api.fiche('BN-1234', { arrivee: '2027-01-10', depart: '2027-01-12' }).subscribe();
    ctrl.expectOne(`${BASE}/annonces/BN-1234?arrivee=2027-01-10&depart=2027-01-12`);
    let similaires: unknown;
    api.similaires('BN-1234', 'nuit').subscribe((r) => (similaires = r));
    ctrl.expectOne(`${BASE}/annonces/BN-1234/similaires?periode=nuit`).flush({ data: [] });
    expect(similaires).toEqual([]);
    api.vue('BN-1234').subscribe();
    expect(ctrl.expectOne(`${BASE}/annonces/BN-1234/vue`).request.method).toBe('POST');
    let contact: unknown;
    api.contact('BN-1234', 'whatsapp').subscribe((r) => (contact = r));
    const c = ctrl.expectOne(`${BASE}/annonces/BN-1234/contact`);
    expect(c.request.body).toEqual({ channel: 'whatsapp' });
    c.flush({ channel: 'whatsapp', phone: '+237690000000' });
    expect(contact).toEqual({ channel: 'whatsapp', phone: '+237690000000' });
    api.signaler('BN-1234', { reason: 'frais_de_visite', comment: 'On m’a demandé 5000 F' }).subscribe();
    const s = ctrl.expectOne(`${BASE}/annonces/BN-1234/signalements`);
    expect(s.request.method).toBe('POST');
    expect(s.request.body).toEqual({ reason: 'frais_de_visite', comment: 'On m’a demandé 5000 F' });
    ctrl.verify();
  });
});
