import { Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { ReferentielService } from './api/referentiel.service';
import { App } from './app';
import { SessionService } from './commun/session.service';

let verifierSession: ReturnType<typeof vi.fn<() => Promise<null>>>;
let fixture: ComponentFixture<App>;

@Component({ template: '' })
class Vide {}

async function monter(routes: Routes = []): Promise<HTMLElement> {
  verifierSession = vi.fn(async () => null);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: ReferentielService, useValue: { quartiersCarteDe: () => signal([]), villes: signal([]) } },
      { provide: SessionService, useValue: { verifierSession, utilisateur: signal(null) } },
    ],
  });
  fixture = TestBed.createComponent(App);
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

  it('pendant la publication, aucune place gardée pour la barre du bas, que la page remplace', async () => {
    const element = await monter([
      { path: '', component: Vide },
      { path: 'publier', component: Vide },
    ]);
    expect(element.classList.contains('sans-barre')).toBe(false);
    await TestBed.inject(Router).navigateByUrl('/publier');
    await fixture.whenStable();
    expect(element.classList.contains('sans-barre')).toBe(true);
  });

  it("pendant la modification d'une annonce aussi, mais pas sur la liste", async () => {
    const element = await monter([
      { path: 'compte/annonces', component: Vide },
      { path: 'compte/annonces/:ref', component: Vide },
    ]);
    await TestBed.inject(Router).navigateByUrl('/compte/annonces/BN-4821');
    await fixture.whenStable();
    expect(element.classList.contains('sans-barre')).toBe(true);
    await TestBed.inject(Router).navigateByUrl('/compte/annonces');
    await fixture.whenStable();
    expect(element.classList.contains('sans-barre')).toBe(false);
  });

  it('vérifie la session une fois, après le premier rendu', async () => {
    await monter();
    expect(verifierSession).toHaveBeenCalledTimes(1);
  });
});
