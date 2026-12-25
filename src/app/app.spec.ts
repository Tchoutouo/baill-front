import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReferentielService } from './api/referentiel.service';
import { App } from './app';

async function monter(): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: ReferentielService, useValue: { quartiersCarte: signal([]) } },
    ],
  });
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('App', () => {
  it("lien d'évitement et zone principale", async () => {
    const element = await monter();
    expect(element.querySelector('a[href="#contenu"]')?.textContent?.trim()).toBe('Aller au contenu');
    const main = element.querySelector('main#contenu');
    expect(main?.getAttribute('tabindex')).toBe('-1');
    expect(main?.querySelector('router-outlet')).not.toBeNull();
    for (const partie of ['bn-sprite', 'bn-en-tete', 'bn-pied', 'bn-barre-mobile', 'bn-messages']) {
      expect(element.querySelector(partie), partie).not.toBeNull();
    }
  });

  it("le lien d'évitement donne le focus à la zone principale, sans changer d'adresse", async () => {
    const element = await monter();
    const clic = new MouseEvent('click', { bubbles: true, cancelable: true });

    element.querySelector('a[href="#contenu"]')?.dispatchEvent(clic);

    expect(clic.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(element.querySelector('main#contenu'));
  });
});
