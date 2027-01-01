import { LOCALE_ID, RESPONSE_INIT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { Introuvable } from './introuvable';

describe('Introuvable', () => {
  let ville: string;
  beforeEach(() => {
    ville = 'yaounde';
    TestBed.configureTestingModule({ providers: [{ provide: VilleChoisie, useFactory: () => ({ slug: signal(ville) }) }] });
  });

  function liens(element: HTMLElement): Record<string, string | null> {
    return Object.fromEntries([...element.querySelectorAll('a')].map((a) => [a.textContent?.trim() ?? '', a.getAttribute('href')]));
  }

  it('pose le statut 404 sur le serveur', () => {
    const init: ResponseInit = {};
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: RESPONSE_INIT, useValue: init }] });
    TestBed.createComponent(Introuvable);
    expect(init.status).toBe(404);
  });

  it("propose le retour à l'accueil", async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Introuvable);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent?.trim()).toBe("Cette page n'existe pas");
    expect(liens(element)["Revenir à l'accueil"]).toBe('/');
    expect(liens(element)['Voir les annonces']).toBe('/recherche');
  });

  it('« Voir les annonces » mène à la ville retenue', async () => {
    ville = 'douala';
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Introuvable);
    await fixture.whenStable();
    expect(liens(fixture.nativeElement as HTMLElement)['Voir les annonces']).toBe('/recherche?ville=douala');
  });

  it("n'est pas indexée", async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'fr' }] });
    const fixture = TestBed.createComponent(Introuvable);
    await fixture.whenStable();
    expect(document.title).toBe('Page introuvable | BailleurNet');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex,follow');
  });

  it('ne fait rien dans le navigateur, sans RESPONSE_INIT', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(() => TestBed.createComponent(Introuvable)).not.toThrow();
  });
});
