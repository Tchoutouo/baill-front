import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthApi } from '../../api/auth.api';
import { User } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { CodeSms } from '../../ui/code-sms/code-sms';
import { Connexion } from './connexion';

@Component({ template: '' })
class Vide {}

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

const tic = () => new Promise((r) => setTimeout(r));

describe('Connexion', () => {
  let deja: User | null;

  beforeEach(() => {
    deja = null;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'connexion', component: Connexion }, { path: '**', component: Vide }], withComponentInputBinding()),
        { provide: SessionService, useValue: { verifierSession: vi.fn(async () => deja), connecte: vi.fn() } },
        { provide: AuthApi, useValue: {} },
      ],
    });
  });

  async function ouvrir(url: string) {
    const harness = await RouterTestingHarness.create();
    const aller = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    await harness.navigateByUrl(url);
    await tic();
    return { harness, aller };
  }

  function connecter(harness: RouterTestingHarness): void {
    const feuille = harness.fixture.debugElement.query(By.directive(CodeSms));
    (feuille.componentInstance as CodeSms).connecte.emit(brice);
  }

  it('titre « Se connecter », et pas dans Google', async () => {
    const { harness } = await ouvrir('/connexion');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Se connecter');
    expect(harness.routeNativeElement?.querySelector('bn-code-sms')).not.toBeNull();
    expect(TestBed.inject(Title).getTitle()).toBe('Se connecter | BailleurNet');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex,follow');
  });

  it('retour vers la page demandée', async () => {
    const { harness, aller } = await ouvrir('/connexion?retour=%2Fpublier');
    connecter(harness);
    expect(aller).toHaveBeenLastCalledWith('/publier', { replaceUrl: true });
  });

  it('sans retour : vers le compte', async () => {
    const { harness, aller } = await ouvrir('/connexion');
    connecter(harness);
    expect(aller).toHaveBeenLastCalledWith('/compte', { replaceUrl: true });
  });

  it('jamais vers un autre site', async () => {
    const { harness, aller } = await ouvrir('/connexion');
    for (const retour of ['//pirate.example', '/\\pirate.example', 'https://pirate.example', 'pirate.example']) {
      await harness.navigateByUrl(`/connexion?retour=${encodeURIComponent(retour)}`);
      connecter(harness);
      expect(aller, retour).toHaveBeenLastCalledWith('/compte', { replaceUrl: true });
      await tic();
    }
  });

  it('déjà connecté : tout de suite vers la page demandée', async () => {
    deja = brice;
    const { aller } = await ouvrir('/connexion?retour=%2Fpublier');
    expect(aller).toHaveBeenLastCalledWith('/publier', { replaceUrl: true });
  });
});
