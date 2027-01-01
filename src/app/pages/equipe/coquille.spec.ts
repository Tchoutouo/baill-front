import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { propre } from '../../../testing/equipe';
import { SessionService } from '../../commun/session.service';
import { ComptesEquipe } from './comptes-equipe';
import { Coquille, defilementPourOnglet } from './coquille';

@Component({ template: '' })
class Vide {}

async function ouvrir(url: string, superAdmin: boolean, quartiersProposes = 0): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        {
          path: 'equipe',
          component: Coquille,
          children: ['', 'relecture', 'annonces/:ref', 'signalements', 'quartiers', 'utilisateurs', 'membres'].map((path) => ({ path, component: Vide })),
        },
      ]),
      { provide: SessionService, useValue: { estSuperAdmin: signal(superAdmin) } },
      { provide: ComptesEquipe, useValue: { quartiersProposes: signal(quartiersProposes), recharger: vi.fn() } },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await harness.fixture.whenStable();
  return harness.fixture.nativeElement as HTMLElement;
}

const liens = (el: HTMLElement) => [...el.querySelectorAll('nav a')].map((a) => propre(a.textContent));
const actifs = (el: HTMLElement) => [...el.querySelectorAll('nav a[aria-current="page"]')].map((a) => propre(a.textContent));

describe('Coquille', () => {
  it("l'onglet Équipe pour le super admin seulement", async () => {
    expect(liens(await ouvrir('/equipe', false))).toEqual(['Tableau', 'Relecture', 'Signalements', 'Quartiers', 'Utilisateurs']);
  });

  it("l'onglet Équipe pour le super admin", async () => {
    const el = await ouvrir('/equipe', true);
    expect(liens(el)).toEqual(['Tableau', 'Relecture', 'Signalements', 'Quartiers', 'Utilisateurs', 'Équipe']);
    expect(el.querySelector('nav a:last-child')?.getAttribute('href')).toBe('/equipe/membres');
  });

  it('le lien de la page ouverte est marqué, le tableau sur /equipe seulement', async () => {
    expect(actifs(await ouvrir('/equipe', false))).toEqual(['Tableau']);
    TestBed.resetTestingModule();
    expect(actifs(await ouvrir('/equipe/signalements', false))).toEqual(['Signalements']);
  });

  it("l'onglet Quartiers mène à /equipe/quartiers, marqué sur cette page", async () => {
    const el = await ouvrir('/equipe/quartiers', false);
    const lien = [...el.querySelectorAll('nav a')].find((a) => propre(a.textContent).startsWith('Quartiers'));
    expect(lien?.getAttribute('href')).toBe('/equipe/quartiers');
    expect(actifs(el)).toEqual(['Quartiers']);
  });

  it("l'onglet Quartiers montre les propositions en attente, rien quand il n'y en a pas", async () => {
    const el = await ouvrir('/equipe', false, 3);
    const lien = [...el.querySelectorAll('nav a')].find((a) => propre(a.textContent).startsWith('Quartiers'))!;
    expect(propre(lien.querySelector('.nombre')?.textContent)).toBe('3');
    expect(propre(lien.textContent)).toBe('Quartiers 3 en attente');
    expect(propre(lien.querySelector('.visuellement-cache')?.textContent)).toBe('en attente');
    TestBed.resetTestingModule();
    const sans = await ouvrir('/equipe', false, 0);
    const vide = [...sans.querySelectorAll('nav a')].find((a) => propre(a.textContent).startsWith('Quartiers'))!;
    expect(vide.querySelector('.nombre')).toBeNull();
  });

  it("une annonce ouverte depuis la relecture garde l'onglet Relecture, comme section", async () => {
    const el = await ouvrir('/equipe/annonces/BN-4821', false);
    expect(actifs(el)).toEqual([]);
    expect([...el.querySelectorAll('nav a[aria-current="true"]')].map((a) => propre(a.textContent))).toEqual(['Relecture']);
  });
});

describe("l'onglet ouvert reste en vue quand les onglets défilent", () => {
  // Barre de 375 px de large ; 12 px de marge au bord.
  it("ne bouge pas la barre quand l'onglet est déjà en vue", () => {
    expect(defilementPourOnglet({ gauche: 120, largeur: 90 }, { defilement: 0, largeur: 375 })).toBeNull();
    expect(defilementPourOnglet({ gauche: 12, largeur: 80 }, { defilement: 0, largeur: 375 })).toBeNull();
  });

  it("amène au bord droit un onglet coupé à droite", () => {
    expect(defilementPourOnglet({ gauche: 300, largeur: 110 }, { defilement: 0, largeur: 375 })).toBe(47);
  });

  it('amène au bord gauche un onglet passé à gauche, sans défiler sous zéro', () => {
    expect(defilementPourOnglet({ gauche: 120, largeur: 90 }, { defilement: 200, largeur: 375 })).toBe(108);
    expect(defilementPourOnglet({ gauche: 12, largeur: 80 }, { defilement: 40, largeur: 375 })).toBe(0);
  });
});
