import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { User } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { EnTete } from './en-tete';

@Component({ template: '' })
class Vide {}

async function surLaPage(url: string, locale = 'fr', utilisateur: User | null = null, ville = 'yaounde'): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Vide },
        { path: 'annonce/:ref', component: Vide },
        { path: 'recherche', component: Vide },
      ]),
      { provide: LOCALE_ID, useValue: locale },
      { provide: SessionService, useValue: { utilisateur: signal(utilisateur) } },
      { provide: VilleChoisie, useValue: { slug: signal(ville) } },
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

  it('Meublés et Logements mènent à la ville retenue', async () => {
    const element = await surLaPage('/', 'fr', null, 'douala');
    expect(href(element, 'Meublés')).toBe('/recherche?ville=douala&periode=nuit');
    expect(href(element, 'Logements')).toBe('/recherche?ville=douala&periode=mois');
  });

  it("vers l'anglais depuis le français, sur la même page", async () => {
    const element = await surLaPage('/annonce/BN-1234?x=1');
    expect(href(element, 'EN')).toBe('/en/annonce/BN-1234?x=1');
  });

  it("vers le français depuis l'anglais, sur la même page", async () => {
    const element = await surLaPage('/recherche?periode=nuit', 'en');
    expect(href(element, 'FR')).toBe('/recherche?periode=nuit');
  });

  it('le prénom quand on est connecté', async () => {
    const brice: User = {
      id: 7,
      phone: '+237699123456',
      first_name: 'Brice',
      last_name: 'Talla',
      email: null,
      email_verified: false,
      role: 'annonceur',
      locale: 'fr',
      created_at: null,
    };
    let element = await surLaPage('/', 'fr', brice);
    expect(href(element, 'Brice')).toBe('/compte');
    expect(element.querySelector('a[href="/compte"] bn-icone')?.getAttribute('nom')).toBe('i-user');
    expect(href(element, 'Se connecter')).toBeUndefined();

    TestBed.resetTestingModule();
    element = await surLaPage('/', 'fr', { ...brice, first_name: null });
    expect(href(element, 'Mon compte')).toBe('/compte');
  });
});
