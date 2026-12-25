import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BarreMobile } from './barre-mobile';

@Component({ template: '' })
class Vide {}

async function surLaPage(url: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(['', 'recherche', 'yaounde/:quartier', 'favoris', 'publier', 'compte'].map((path) => ({ path, component: Vide }))),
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

  it.each(['/', '/recherche?periode=nuit', '/yaounde/bastos'])('Explorer est l’onglet actif sur %s', async (url) => {
    expect(courants(await surLaPage(url))).toEqual(['Explorer']);
  });

  it('Favoris est le seul onglet actif sur /favoris', async () => {
    expect(courants(await surLaPage('/favoris'))).toEqual(['Favoris']);
  });
});
