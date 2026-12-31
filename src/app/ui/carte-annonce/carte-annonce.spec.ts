import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Carte } from '../../api/modeles';
import { FavorisService } from '../../commun/favoris.service';
import { CarteAnnonce } from './carte-annonce';

const PHOTO = {
  color: '#8a7f6e',
  width: 1600,
  height: 1200,
  sizes: [
    { w: 800, url: 'https://api.test/p/800.webp' },
    { w: 400, url: 'https://api.test/p/400.webp' },
    { w: 1600, url: 'https://api.test/p/1600.webp' },
  ],
};

function carte(modif: Partial<Carte> = {}): Carte {
  return {
    reference: 'BN-4821',
    slug: 'chambre-moderne',
    title: 'Chambre moderne',
    type: 'chambre',
    furnished: false,
    publisher: 'agent',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'melen', name: 'Melen', status: 'valide' },
    photo: PHOTO,
    price_month: 25000,
    entry_total: 100000,
    commission: 25000,
    price_night: null,
    price_week: null,
    stay: null,
    published_at: '2027-01-05T10:00:00+01:00',
    confirmed_at: null,
    freshness_at: null,
    ...modif,
  };
}

const NUIT: Partial<Carte> = { price_month: null, entry_total: null, commission: null, price_night: 15000, publisher: 'proprietaire' };

async function monter(annonce: Carte, entrees: Record<string, unknown> = {}): Promise<ComponentFixture<CarteAnnonce>> {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture = TestBed.createComponent(CarteAnnonce);
  fixture.componentRef.setInput('annonce', annonce);
  fixture.componentRef.setInput('periode', 'mois');
  for (const [nom, valeur] of Object.entries(entrees)) {
    fixture.componentRef.setInput(nom, valeur);
  }
  await fixture.whenStable();
  return fixture;
}

// Seules les espaces ordinaires du gabarit sont ramenées à une seule : les espaces fines et insécables restent.
function texte(element: HTMLElement, selecteur: string): string | undefined {
  return element.querySelector(selecteur)?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim();
}

function lien(element: HTMLElement): URL {
  return new URL(element.querySelector('a')!.getAttribute('href')!, 'http://bailleurnet.test');
}

describe('CarteAnnonce', () => {
  beforeEach(() => localStorage.clear());

  it('au mois, agent', async () => {
    const e: HTMLElement = (await monter(carte())).nativeElement;
    expect(texte(e, '.k-title')).toBe('Chambre moderne');
    expect(texte(e, '.k-meta')).toBe('Melen Agent');
    expect(e.querySelector('.who')?.classList).toContain('agent');
    expect(texte(e, '.k-price')).toBe('25\u202f000\u00a0FCFA par mois');
    expect(texte(e, '.k-entry')).toBe("100\u202f000\u00a0FCFA à l'entrée");
    expect(texte(e, '.k-note')).toBe("dont 25\u202f000\u00a0FCFA de commission d'agent");
    expect(lien(e).pathname).toBe('/annonce/BN-4821/chambre-moderne');
    expect(lien(e).search).toBe('');
  });

  it('avecVille : « Quartier, Ville » ; sans, le quartier seul', async () => {
    const douala = carte({ ville: { slug: 'douala', name: 'Douala' }, quartier: { slug: 'akwa', name: 'Akwa', status: 'valide' } });
    expect(texte((await monter(douala, { avecVille: true })).nativeElement, '.k-meta')).toBe('Akwa, Douala Agent');
    TestBed.resetTestingModule();
    expect(texte((await monter(douala)).nativeElement, '.k-meta')).toBe('Akwa Agent');
  });

  it('propriétaire : pas de commission', async () => {
    const e: HTMLElement = (await monter(carte({ publisher: 'proprietaire', commission: null }))).nativeElement;
    expect(texte(e, '.who')).toBe('Propriétaire');
    expect(e.querySelector('.who')?.classList).not.toContain('agent');
    expect(e.querySelector('.k-note')).toBeNull();
    expect(e.textContent).not.toContain('commission');
  });

  it("agent sans commission : pas de ligne « dont … »", async () => {
    const e: HTMLElement = (await monter(carte({ commission: 0 }))).nativeElement;
    expect(e.querySelector('.k-note')).toBeNull();
  });

  it('à la nuit avec un séjour', async () => {
    const e: HTMLElement = (
      await monter(carte({ ...NUIT, stay: { nights: 3, total: 45000 } }), {
        periode: 'nuit',
        dates: { arrivee: '2027-01-08', depart: '2027-01-11' },
      })
    ).nativeElement;
    expect(texte(e, '.k-price')).toBe('15\u202f000\u00a0FCFA par nuit');
    expect(texte(e, '.k-entry')).toBe('45\u202f000\u00a0FCFA pour 3 nuits');
    expect(lien(e).pathname).toBe('/annonce/BN-4821/chambre-moderne');
    expect(Object.fromEntries(lien(e).searchParams)).toEqual({ arrivee: '2027-01-08', depart: '2027-01-11' });
  });

  it('une seule nuit', async () => {
    const e: HTMLElement = (await monter(carte({ ...NUIT, stay: { nights: 1, total: 15000 } }), { periode: 'nuit' })).nativeElement;
    expect(texte(e, '.k-entry')).toBe('15\u202f000\u00a0FCFA pour 1 nuit');
  });

  it("la période dans le lien seulement si l'annonce a les deux prix", async () => {
    const e: HTMLElement = (await monter(carte({ price_night: 15000 }), { periode: 'nuit' })).nativeElement;
    expect(lien(e).searchParams.get('periode')).toBe('nuit');
    expect(texte(e, '.k-price')).toBe('15\u202f000\u00a0FCFA par nuit');
  });

  it("sans le prix de la période demandée, l'autre prix", async () => {
    const e: HTMLElement = (await monter(carte(NUIT), { periode: 'mois' })).nativeElement;
    expect(texte(e, '.k-price')).toBe('15\u202f000\u00a0FCFA par nuit');
  });

  it('la photo : srcset, sizes, la plus petite en src, dimensions, chargement différé', async () => {
    const e: HTMLElement = (await monter(carte())).nativeElement;
    const img = e.querySelector('img')!;
    expect(img.getAttribute('srcset')).toBe('https://api.test/p/400.webp 400w, https://api.test/p/800.webp 800w, https://api.test/p/1600.webp 1600w');
    expect(img.getAttribute('sizes')).toBe('(min-width: 900px) 320px, 100vw');
    expect(img.getAttribute('src')).toBe('https://api.test/p/400.webp');
    expect(img.getAttribute('width')).toBe('1600');
    expect(img.getAttribute('height')).toBe('1200');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.hasAttribute('fetchpriority')).toBe(false);
    expect((e.querySelector('bn-photo') as HTMLElement).style.backgroundColor).toBe('rgb(138, 127, 110)');
  });

  it('la photo prioritaire se charge tout de suite', async () => {
    const e: HTMLElement = (await monter(carte(), { prioritaire: true, sizes: '214px' })).nativeElement;
    const img = e.querySelector('img')!;
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(img.getAttribute('sizes')).toBe('214px');
  });

  it('sans photo', async () => {
    const e: HTMLElement = (await monter(carte({ photo: null }))).nativeElement;
    expect(e.querySelector('img')).toBeNull();
    expect(e.querySelector('bn-photo use')?.getAttribute('href')).toBe('#i-camera');
  });

  it('le cœur', async () => {
    const fixture = await monter(carte());
    const e: HTMLElement = fixture.nativeElement;
    const favoris = TestBed.inject(FavorisService);
    const basculer = vi.spyOn(favoris, 'basculer');
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    const coeur = e.querySelector('button')!;
    expect(coeur.closest('a')).toBeNull();
    expect(coeur.getAttribute('aria-pressed')).toBe('false');
    const libelle = coeur.getAttribute('aria-label');
    expect(libelle).toContain('Chambre moderne');

    coeur.click();
    await fixture.whenStable();
    expect(basculer).toHaveBeenCalledWith('BN-4821');
    expect(coeur.getAttribute('aria-pressed')).toBe('true');
    // Un bouton à bascule garde le même libellé : c'est aria-pressed qui dit l'état.
    expect(coeur.getAttribute('aria-label')).toBe(libelle);
    expect(navigation).not.toHaveBeenCalled();
  });

  it('jamais « Vérifié »', async () => {
    const e: HTMLElement = (await monter(carte())).nativeElement;
    expect(e.textContent).not.toContain('Vérifié');
  });
});
