import { Component, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { EnTete } from './en-tete';

@Component({ template: '' })
class Vide {}

async function surLaPage(url: string, locale = 'fr'): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Vide },
        { path: 'annonce/:ref', component: Vide },
        { path: 'recherche', component: Vide },
      ]),
      { provide: LOCALE_ID, useValue: locale },
    ],
  });
  const fixture = TestBed.createComponent(EnTete);
  await TestBed.inject(Router).navigateByUrl(url);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

function href(element: HTMLElement, texte: string): string | null | undefined {
  return [...element.querySelectorAll('a')].find((a) => a.textContent?.trim() === texte)?.getAttribute('href');
}

describe('EnTete', () => {
  it('les liens du haut', async () => {
    const element = await surLaPage('/');
    expect(href(element, 'BailleurNet')).toBe('/');
    expect(href(element, 'Meublés')).toBe('/recherche?periode=nuit');
    expect(href(element, 'Logements')).toBe('/recherche?periode=mois');
    expect(href(element, 'Favoris')).toBe('/favoris');
    expect(href(element, 'Publier une annonce')).toBe('/publier');
    expect(href(element, 'Se connecter')).toBe('/connexion');
  });

  it("vers l'anglais depuis le français, sur la même page", async () => {
    const element = await surLaPage('/annonce/BN-1234?x=1');
    expect(href(element, 'EN')).toBe('/en/annonce/BN-1234?x=1');
  });

  it("vers le français depuis l'anglais, sur la même page", async () => {
    const element = await surLaPage('/recherche?periode=nuit', 'en');
    expect(href(element, 'FR')).toBe('/recherche?periode=nuit');
  });
});
