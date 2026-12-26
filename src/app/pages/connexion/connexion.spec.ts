import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthApi } from '../../api/auth.api';
import { User } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { FormulaireConnexionFactice } from '../../../testing/connexion';
import { FormulaireConnexion } from '../../ui/connexion/formulaire-connexion';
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
    TestBed.overrideComponent(Connexion, { remove: { imports: [FormulaireConnexion] }, add: { imports: [FormulaireConnexionFactice] } });
  });

  async function ouvrir(url: string) {
    const harness = await RouterTestingHarness.create();
    const aller = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    await harness.navigateByUrl(url);
    await tic();
    return { harness, aller };
  }

  const formulaire = (harness: RouterTestingHarness) =>
    harness.fixture.debugElement.query(By.directive(FormulaireConnexionFactice)).componentInstance as FormulaireConnexionFactice;
  const titre = (harness: RouterTestingHarness) => harness.routeNativeElement?.querySelector('h1')?.textContent?.trim();

  function connecter(harness: RouterTestingHarness): void {
    formulaire(harness).connecte.emit(brice);
  }

  it('titre « Se connecter », et pas dans Google', async () => {
    const { harness } = await ouvrir('/connexion');
    expect(titre(harness)).toBe('Se connecter');
    expect(formulaire(harness).mode()).toBe('connexion');
    expect(TestBed.inject(Title).getTitle()).toBe('Se connecter | BailleurNet');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex,follow');
  });

  it('?mode=inscription : titre « Créer un compte », formulaire en mode inscription', async () => {
    const { harness } = await ouvrir('/connexion?mode=inscription');
    expect(titre(harness)).toBe('Créer un compte');
    expect(formulaire(harness).mode()).toBe('inscription');
    expect(TestBed.inject(Title).getTitle()).toBe('Créer un compte | BailleurNet');
  });

  it('?mode=oubli : titre « Mot de passe oublié » ; un autre mode : la connexion', async () => {
    const { harness } = await ouvrir('/connexion?mode=oubli');
    expect(titre(harness)).toBe('Mot de passe oublié');
    expect(formulaire(harness).mode()).toBe('oubli');
    await harness.navigateByUrl('/connexion?mode=pirate');
    await tic();
    expect(titre(harness)).toBe('Se connecter');
    expect(formulaire(harness).mode()).toBe('connexion');
  });

  it('le titre suit le mode choisi dans le formulaire', async () => {
    const { harness } = await ouvrir('/connexion');
    formulaire(harness).mode.set('inscription');
    await tic();
    await harness.fixture.whenStable();
    expect(titre(harness)).toBe('Créer un compte');
    expect(TestBed.inject(Title).getTitle()).toBe('Créer un compte | BailleurNet');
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
