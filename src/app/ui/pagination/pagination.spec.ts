import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Pagination } from './pagination';

let reglage = { page: 1, derniere: 1 };

/** La page de résultats simulée : la pagination y suit l'adresse courante. */
@Component({
  imports: [Pagination],
  template: `<bn-pagination [page]="page" [derniere]="derniere" />`,
})
class Resultats {
  readonly page = reglage.page;
  readonly derniere = reglage.derniere;
}

describe('Pagination', () => {
  async function afficher(url: string, page: number, derniere: number): Promise<HTMLElement> {
    reglage = { page, derniere };
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'recherche', component: Resultats }])] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, Resultats);
    return harness.routeNativeElement!;
  }

  function lien(el: HTMLElement, texte: string): HTMLAnchorElement | undefined {
    return [...el.querySelectorAll('a')].find((a) => a.textContent!.trim() === texte);
  }

  it('rien sous 2 pages', async () => {
    const el = await afficher('/recherche?periode=mois', 1, 1);

    expect(el.querySelector('nav')).toBeNull();
  });

  it('« Page 2 sur 5 », la précédente sans numéro de page, la suivante, les autres paramètres gardés', async () => {
    const el = await afficher('/recherche?periode=nuit&quartier=melen&page=2', 2, 5);

    expect(el.querySelector('nav')!.textContent).toContain('Page 2 sur 5');
    expect(lien(el, 'Précédente')!.getAttribute('href')).toBe('/recherche?periode=nuit&quartier=melen');
    expect(lien(el, 'Suivante')!.getAttribute('href')).toBe('/recherche?periode=nuit&quartier=melen&page=3');
  });

  it('pas de précédente en page 1, pas de suivante en dernière page', async () => {
    const premiere = await afficher('/recherche?periode=mois', 1, 3);
    expect(lien(premiere, 'Précédente')).toBeUndefined();
    expect(lien(premiere, 'Suivante')!.getAttribute('href')).toBe('/recherche?periode=mois&page=2');

    TestBed.resetTestingModule();
    const derniere = await afficher('/recherche?periode=mois&page=3', 3, 3);
    expect(lien(derniere, 'Suivante')).toBeUndefined();
    expect(lien(derniere, 'Précédente')!.getAttribute('href')).toBe('/recherche?periode=mois&page=2');
  });

  it('une page au-delà de la dernière (adresse bricolée) : la précédente mène à la dernière', async () => {
    const el = await afficher('/recherche?periode=mois&page=99', 99, 3);

    expect(lien(el, 'Précédente')!.getAttribute('href')).toBe('/recherche?periode=mois&page=3');
    expect(lien(el, 'Suivante')).toBeUndefined();
  });
});
