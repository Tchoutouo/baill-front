import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReferentielService } from '../../api/referentiel.service';
import { AIDE_WHATSAPP } from '../../config';
import { Pied } from './pied';

function monter(aide: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: AIDE_WHATSAPP, useValue: aide },
      {
        provide: ReferentielService,
        useValue: { quartiersCarteDe: () => signal([{ slug: 'bastos', name: 'Bastos' }, { slug: 'tsinga', name: 'Tsinga' }]) },
      },
    ],
  });
  return TestBed.createComponent(Pied);
}

function lien(element: HTMLElement, texte: string): HTMLAnchorElement | undefined {
  return [...element.querySelectorAll('a')].find((a) => a.textContent?.trim() === texte);
}

describe('Pied', () => {
  it("les quartiers de la carte, dans l'ordre", async () => {
    const fixture = monter('');
    await fixture.whenStable();
    const liens = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.quartiers a')].map((a) => a.getAttribute('href'));
    expect(liens).toEqual(['/yaounde/bastos', '/yaounde/tsinga']);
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
