import { PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HorsLigne } from './hors-ligne';

const texte = (e: HTMLElement) => e.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';

async function monter(serveur = false): Promise<ComponentFixture<HorsLigne>> {
  TestBed.configureTestingModule({ providers: serveur ? [{ provide: PLATFORM_ID, useValue: 'server' }] : [] });
  const fixture = TestBed.createComponent(HorsLigne);
  await fixture.whenStable();
  return fixture;
}

describe('HorsLigne', () => {
  afterEach(() => Reflect.deleteProperty(navigator, 'onLine'));

  it('bande à la perte de connexion', async () => {
    const fixture = await monter();
    const e: HTMLElement = fixture.nativeElement;
    expect(texte(e)).toBe('');

    window.dispatchEvent(new Event('offline'));
    await fixture.whenStable();
    expect(texte(e)).toBe('Vous êtes hors connexion. Les annonces que vous avez déjà ouvertes restent consultables.');
    // La zone annoncée existe avant le message : les lecteurs d'écran le lisent quand il arrive.
    expect(e.querySelector('[role="status"]')?.textContent).toContain('Vous êtes hors connexion.');

    window.dispatchEvent(new Event('online'));
    await fixture.whenStable();
    expect(texte(e)).toBe('');
    expect(e.querySelector('[role="status"]')).not.toBeNull();
  });

  it("ouverte sans connexion (l'app installée, depuis le cache) : la bande d'emblée", async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    const fixture = await monter();
    expect(texte(fixture.nativeElement)).toContain('Vous êtes hors connexion.');
  });

  it('rien sur le serveur', async () => {
    const fixture = await monter(true);
    window.dispatchEvent(new Event('offline'));
    await fixture.whenStable();
    expect(texte(fixture.nativeElement)).toBe('');
  });
});
