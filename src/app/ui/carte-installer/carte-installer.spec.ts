import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EcranService } from '../../commun/ecran';
import { InstallationService } from '../../commun/installation.service';
import { CarteInstaller } from './carte-installer';

const NBSP = '\u00a0';
const texte = (e: Element | null) => e?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';

interface Etat {
  invite?: boolean;
  estIos?: boolean;
  estInstallee?: boolean;
  masquee?: boolean;
  large?: boolean;
}

async function monter(etat: Etat = {}) {
  const masquee = signal(etat.masquee ?? false);
  const invite = signal(etat.invite ?? false);
  const installation = {
    invite: invite.asReadonly(),
    estIos: etat.estIos ?? false,
    estInstallee: etat.estInstallee ?? false,
    masquee: masquee.asReadonly(),
    installer: vi.fn(async () => {
      invite.set(false);
      return 'accepted' as const;
    }),
    masquer: vi.fn(() => masquee.set(true)),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: InstallationService, useValue: installation },
      { provide: EcranService, useValue: { large: signal(etat.large ?? false) } },
    ],
  });
  const fixture = TestBed.createComponent(CarteInstaller);
  await fixture.whenStable();
  const e: HTMLElement = fixture.nativeElement;
  const bouton = (nom: string) => [...e.querySelectorAll('button')].find((b) => texte(b) === nom);
  return { fixture, e, installation, bouton };
}

describe('CarteInstaller', () => {
  it('Android : bouton Installer', async () => {
    const { fixture, e, installation, bouton } = await monter({ invite: true });
    expect(texte(e.querySelector('h2'))).toBe('Installer BailleurNet');
    expect(texte(e.querySelector('p'))).toBe(`Ajoutez BailleurNet à votre écran d'accueil${NBSP}: il s'ouvre comme une application, même avec une connexion faible.`);
    expect(e.textContent).not.toContain('Touchez le bouton Partager');

    bouton('Installer')!.click();
    await fixture.whenStable();
    expect(installation.installer).toHaveBeenCalledTimes(1);
    // Installée (ou invite utilisée) : la carte s'en va.
    expect(e.querySelector('h2')).toBeNull();
  });

  it('iPhone : explication', async () => {
    const { e, bouton } = await monter({ estIos: true });
    expect(texte(e.querySelector('h2'))).toBe('Installer BailleurNet');
    const p = e.querySelector('p')!;
    expect(texte(p)).toBe(`Touchez le bouton Partager , puis «${NBSP}Sur l'écran d'accueil${NBSP}».`);
    expect(p.querySelector('use')?.getAttribute('href')).toBe('#i-share');
    expect(bouton('Installer')).toBeUndefined();
  });

  it('Masquer : la carte disparaît pour 30 jours', async () => {
    const { fixture, e, installation, bouton } = await monter({ invite: true });
    // Une croix, nommée « Masquer » pour les lecteurs d'écran.
    const masquer = bouton('Masquer')!;
    expect(masquer.querySelector('.visuellement-cache')).not.toBeNull();
    expect(masquer.querySelector('use')?.getAttribute('href')).toBe('#i-close');
    masquer.click();
    await fixture.whenStable();
    expect(installation.masquer).toHaveBeenCalledTimes(1);
    expect(texte(e)).toBe('');
  });

  it('déjà installée : rien', async () => {
    const { e } = await monter({ invite: true, estIos: true, estInstallee: true });
    expect(texte(e)).toBe('');
  });

  it('écran large : rien', async () => {
    const { e } = await monter({ invite: true, estIos: true, large: true });
    expect(texte(e)).toBe('');
  });

  it("masquée, ou ni invite ni iPhone : rien", async () => {
    expect(texte((await monter({ invite: true, masquee: true })).e)).toBe('');
    TestBed.resetTestingModule();
    expect(texte((await monter({})).e)).toBe('');
  });
});
