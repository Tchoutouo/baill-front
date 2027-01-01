import { LOCALE_ID, PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Ville } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { InstallationService } from '../../commun/installation.service';
import { AIDE_WHATSAPP } from '../../config';
import { Pied } from './pied';

const ville = (slug: string, name: string, listings: number): Ville => ({ slug, name, has_map: slug === 'yaounde', country: { code: 'CM', name: 'Cameroun' }, listings });

interface Installation {
  invite: boolean;
  estIos: boolean;
  estInstallee: boolean;
}

let installer: ReturnType<typeof vi.fn>;

function monter(aide: string, installation: Partial<Installation> = {}, plateforme = 'browser') {
  installer = vi.fn(async () => 'accepted');
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: PLATFORM_ID, useValue: plateforme },
      { provide: AIDE_WHATSAPP, useValue: aide },
      {
        provide: ReferentielService,
        useValue: {
          quartiersCarteDe: () => signal([{ slug: 'bastos', name: 'Bastos' }, { slug: 'melen', name: 'Melen' }]),
          villes: signal([ville('yaounde', 'Yaoundé', 12), ville('garoua', 'Garoua', 0), ville('douala', 'Douala', 3)]),
        },
      },
      {
        provide: InstallationService,
        useValue: {
          invite: signal(installation.invite ?? false),
          estIos: installation.estIos ?? false,
          estInstallee: installation.estInstallee ?? false,
          installer,
        },
      },
    ],
  });
  return TestBed.createComponent(Pied);
}

async function stable(fixture: ComponentFixture<Pied>): Promise<HTMLElement> {
  await fixture.whenStable();
  await new Promise((r) => setTimeout(r));
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
const boutonInstaller = (el: HTMLElement) => [...el.querySelectorAll('button')].find((b) => propre(b.textContent) === "Installer l'application");

function lien(element: HTMLElement, texte: string): HTMLAnchorElement | undefined {
  return [...element.querySelectorAll('a')].find((a) => a.textContent?.trim() === texte);
}

describe('Pied', () => {
  it("« Quartiers à Yaoundé » : les quartiers de la carte, dans l'ordre", async () => {
    const el = await stable(monter(''));
    expect(propre(el.querySelector('.quartiers')?.closest('div')?.querySelector('h2')?.textContent)).toBe('Quartiers à Yaoundé');
    const liens = [...el.querySelectorAll('.quartiers a')].map((a) => a.getAttribute('href'));
    expect(liens).toEqual(['/yaounde/bastos', '/yaounde/melen']);
  });

  it('« Villes » : les villes qui ont des annonces, par nom, vers la recherche de chacune', async () => {
    const el = await stable(monter(''));
    const colonne = el.querySelector('.villes')!;
    expect(propre(colonne.closest('div')?.querySelector('h2')?.textContent)).toBe('Villes');
    const liens = [...colonne.querySelectorAll('a')];
    expect(liens.map((a) => propre(a.textContent))).toEqual(['Douala', 'Yaoundé']);
    expect(liens.map((a) => a.getAttribute('href'))).toEqual(['/recherche?ville=douala', '/recherche']);
  });

  it('« BailleurNet, Cameroun »', async () => {
    const el = await stable(monter(''));
    expect(propre(el.querySelector('.fin')?.textContent)).toContain('BailleurNet, Cameroun');
    expect(propre(el.textContent)).not.toContain('BailleurNet, Yaoundé');
  });

  it("« Installer l'application » avec l'invite du navigateur : il l'ouvre", async () => {
    const el = await stable(monter('', { invite: true }));
    boutonInstaller(el)!.click();
    expect(installer).toHaveBeenCalledTimes(1);
  });

  it("« Installer l'application » sur iPhone : une feuille explique le geste Partager", async () => {
    const fixture = monter('', { estIos: true });
    const el = await stable(fixture);
    expect(el.querySelector('dialog[open]')).toBeNull();
    boutonInstaller(el)!.click();
    await stable(fixture);
    const feuille = el.querySelector('dialog[open]');
    expect(propre(feuille?.querySelector('h2')?.textContent)).toBe("Installer l'application");
    expect(propre(feuille?.textContent)).toContain("Touchez le bouton Partager , puis « Sur l'écran d'accueil ».");
    expect(installer).not.toHaveBeenCalled();
  });

  it('pas de bouton : application installée, ni invite ni iPhone, ou rendu serveur', async () => {
    expect(boutonInstaller(await stable(monter('', { invite: true, estInstallee: true })))).toBeUndefined();
    TestBed.resetTestingModule();
    expect(boutonInstaller(await stable(monter('')))).toBeUndefined();
    TestBed.resetTestingModule();
    expect(boutonInstaller(await stable(monter('', { invite: true, estIos: true }, 'server')))).toBeUndefined();
  });

  it('aide sur WhatsApp selon le réglage', async () => {
    const sans = monter('');
    await sans.whenStable();
    expect(lien(sans.nativeElement, 'Aide sur WhatsApp')).toBeUndefined();

    TestBed.resetTestingModule();
    const avec = monter('+237699000000');
    await avec.whenStable();
    expect(lien(avec.nativeElement, 'Aide sur WhatsApp')?.getAttribute('href')).toBe('https://wa.me/237699000000');
  });

  it('les autres liens', async () => {
    const fixture = monter('');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(lien(element, 'À propos')?.getAttribute('href')).toBe('/comment-ca-marche');
    expect(lien(element, 'Comment signaler une annonce')?.getAttribute('href')).toBe('/comment-ca-marche#signaler');
    expect(lien(element, "Conditions d'utilisation")?.getAttribute('href')).toBe('/conditions');
    expect(lien(element, 'Confidentialité')?.getAttribute('href')).toBe('/confidentialite');
    expect(lien(element, 'English')?.getAttribute('href')).toBe('/en/');
    expect(lien(element, 'Français')).toBeUndefined();
    expect(lien(element, 'Publier une annonce')?.getAttribute('href')).toBe('/publier');
  });
});
