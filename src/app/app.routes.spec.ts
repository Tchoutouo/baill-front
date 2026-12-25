import { Route } from '@angular/router';
import { RenderMode } from '@angular/ssr';
import { routes } from './app.routes';
import { serverRoutes } from './app.routes.server';
import { connecteGuard, equipeGuard, superAdminGuard } from './commun/gardes';
import { Confirmation } from './pages/confirmation/confirmation';
import { MesAnnonces } from './pages/mes-annonces/mes-annonces';
import { ModifierAnnonce } from './pages/mes-annonces/modifier';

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
    expect(pages.map((r) => r.path)).toEqual(['', 'relecture', 'annonces/:ref', 'signalements', 'utilisateurs', 'membres']);
    expect(pages.find((r) => r.path === 'membres')?.canActivate).toEqual([superAdminGuard]);
    expect(routes.at(-1)?.path).toBe('**');
  });

  it('rendues dans le navigateur', () => {
    for (const chemin of ['equipe', 'equipe/relecture', 'equipe/annonces/:ref', 'equipe/signalements', 'equipe/utilisateurs', 'equipe/membres']) {
      expect(serverRoutes.find((r) => r.path === chemin)?.renderMode).toBe(RenderMode.Client);
    }
  });
});
