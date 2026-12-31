import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { villeQuartierMatcher } from '../../regles/villes';
import { BarreMobile } from './barre-mobile';

@Component({ template: '' })
class Vide {}

async function surLaPage(url: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        '',
        'recherche',
        'favoris',
        'publier',
        'compte',
        'compte/annonces',
        'compte/annonces/:ref',
        'annonce/:ref/:slug',
      ]
        .map((path) => ({ path, component: Vide }))
        .concat([{ matcher: villeQuartierMatcher, component: Vide } as never])),
    ],
  });
  const fixture = TestBed.createComponent(BarreMobile);
  await TestBed.inject(Router).navigateByUrl(url);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

function courants(element: HTMLElement): string[] {
  return [...element.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent?.trim() ?? '');
}

describe('BarreMobile', () => {
  it('quatre onglets', async () => {
    const element = await surLaPage('/');
    const liens = [...element.querySelectorAll('a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(liens).toEqual([
      ['Explorer', '/'],
      ['Favoris', '/favoris'],
      ['Publier', '/publier'],
      ['Profil', '/compte'],
    ]);
  });

  it.each(['/', '/recherche?periode=nuit', '/yaounde/bastos', '/douala/akwa', '/douala/akwa?periode=nuit'])('Explorer est l’onglet actif sur %s', async (url) => {
    expect(courants(await surLaPage(url))).toEqual(['Explorer']);
  });

  it('Favoris est le seul onglet actif sur /favoris', async () => {
    expect(courants(await surLaPage('/favoris'))).toEqual(['Favoris']);
  });

  it('se cache sur une fiche, où la barre « Contacter » prend sa place', async () => {
    expect((await surLaPage('/annonce/BN-2317/studio')).classList.contains('cachee')).toBe(true);
  });

  it('se cache pendant la publication, où la page a sa propre barre', async () => {
    expect((await surLaPage('/publier')).classList.contains('cachee')).toBe(true);
  });

  it("se cache pendant la modification d'une annonce, où la page a sa propre barre", async () => {
    expect((await surLaPage('/compte/annonces/BN-4821')).classList.contains('cachee')).toBe(true);
  });

  it('reste visible sur la liste de Mes annonces', async () => {
    expect((await surLaPage('/compte/annonces')).classList.contains('cachee')).toBe(false);
  });

  it('reste visible hors des fiches', async () => {
    expect((await surLaPage('/recherche')).classList.contains('cachee')).toBe(false);
  });

  it("cachée, elle ne crée pas ses liens : rien à hydrater sur une fiche, et ils reviennent en la quittant", async () => {
    const element = await surLaPage('/annonce/BN-2317/studio');
    expect(element.querySelector('nav')).toBeNull();
    await TestBed.inject(Router).navigateByUrl('/recherche');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(element.classList.contains('cachee')).toBe(false);
    expect(element.querySelectorAll('nav a').length).toBe(4);
  });
});
