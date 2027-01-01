import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Route, Router } from '@angular/router';
import { RenderMode } from '@angular/ssr';
import { routes } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { connecteGuard, equipeGuard, superAdminGuard } from './commun/gardes';
import { Confirmation } from './pages/confirmation/confirmation';
import { ComptesEquipe } from './pages/equipe/comptes-equipe';
import { MesAnnonces } from './pages/mes-annonces/mes-annonces';
import { ModifierAnnonce } from './pages/mes-annonces/modifier';
import { QuartierPage } from './pages/quartier/quartier';
import { villeQuartierMatcher } from './regles/villes';

const route = (chemin: string) => routes.find((r) => r.path === chemin);

describe("routes de l'espace bailleur", () => {
  it('Mes annonces et la modification demandent une session ; le lien du SMS, non', async () => {
    expect(route('compte/annonces')?.canActivate).toEqual([connecteGuard]);
    expect(route('compte/annonces/:ref')?.canActivate).toEqual([connecteGuard]);
    expect(route('c/:token')?.canActivate).toBeUndefined();
    expect(await route('compte/annonces')?.loadComponent?.()).toBe(MesAnnonces);
    expect(await route('compte/annonces/:ref')?.loadComponent?.()).toBe(ModifierAnnonce);
    expect(await route('c/:token')?.loadComponent?.()).toBe(Confirmation);
    // Avant la page introuvable, qui prend tout le reste.
    expect(routes.at(-1)?.path).toBe('**');
  });

  it('rendues dans le navigateur, qui seul envoie le cookie de session', () => {
    for (const chemin of ['compte/annonces', 'compte/annonces/:ref', 'c/:token']) {
      expect(serverRoutes.find((r) => r.path === chemin)?.renderMode).toBe(RenderMode.Client);
    }
  });
});

describe("routes de l'équipe", () => {
  it("chargées à part, derrière la garde de l'équipe ; les membres pour le super admin", async () => {
    const equipe = route('equipe');
    expect(equipe?.canActivate).toEqual([equipeGuard]);
    const enfants = (await equipe?.loadChildren?.()) as Route[];
    expect(enfants.map((r) => r.path)).toEqual(['']);
    const pages = enfants[0].children ?? [];
    expect(pages.map((r) => r.path)).toEqual(['', 'relecture', 'annonces/:ref', 'signalements', 'quartiers', 'utilisateurs', 'membres']);
    // Le compte du menu (quartiers proposés) vit avec la coquille, partagé par ses pages.
    expect(enfants[0].providers).toEqual([ComptesEquipe]);
    expect(pages.find((r) => r.path === 'membres')?.canActivate).toEqual([superAdminGuard]);
    expect(routes.at(-1)?.path).toBe('**');
  });

  it('rendues dans le navigateur', () => {
    for (const chemin of [
      'equipe',
      'equipe/relecture',
      'equipe/annonces/:ref',
      'equipe/signalements',
      'equipe/quartiers',
      'equipe/utilisateurs',
      'equipe/membres',
    ]) {
      expect(serverRoutes.find((r) => r.path === chemin)?.renderMode).toBe(RenderMode.Client);
    }
  });
});

@Component({ template: '' })
class Vide {}

describe('les pages de quartier de chaque ville', () => {
  const indice = (r: (route: Route) => boolean) => routes.findIndex(r);

  it('/{ville}/{quartier} après les routes fixes, juste avant la page introuvable ; rendues par le serveur (**)', async () => {
    const i = indice((r) => r.matcher === villeQuartierMatcher);
    expect(i).toBe(routes.length - 2);
    expect(await routes[i].loadComponent?.()).toBe(QuartierPage);
    expect(routes.some((r) => r.path === 'yaounde/:quartier')).toBe(false);
    expect(serverRoutes.some((r) => r.path === 'yaounde/:quartier')).toBe(false);
    expect(serverRoutes.at(-1)).toEqual({ path: '**', renderMode: RenderMode.Server });
  });

  it('le routeur, avec les vraies routes dans leur ordre : chaque adresse trouve sa page', async () => {
    // Chaque route garde son chemin ou son matcher ; un composant vide dit laquelle a répondu.
    const copies: Route[] = routes.map((r, i) => ({ path: r.path, matcher: r.matcher, pathMatch: r.pathMatch, component: Vide, data: { i } }));
    TestBed.configureTestingModule({ providers: [provideRouter(copies)] });
    const router = TestBed.inject(Router);
    const repond = async (url: string) => {
      await router.navigateByUrl(url);
      return router.routerState.snapshot.root.firstChild?.data['i'];
    };
    const quartier = indice((r) => r.matcher === villeQuartierMatcher);
    expect(await repond('/douala/akwa')).toBe(quartier);
    expect(await repond('/yaounde/melen?periode=nuit')).toBe(quartier);
    expect(await repond('/annonce/BN-12')).toBe(indice((r) => r.path === 'annonce/:ref'));
    expect(await repond('/compte/annonces')).toBe(indice((r) => r.path === 'compte/annonces'));
    expect(await repond('/douala')).toBe(routes.length - 1);
    expect(await repond('/douala/akwa/x')).toBe(routes.length - 1);
  });
});
