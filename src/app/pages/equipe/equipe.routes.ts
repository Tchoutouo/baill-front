import { Routes } from '@angular/router';
import { superAdminGuard } from '../../commun/gardes';
import { Coquille } from './coquille';

/** L'espace équipe, chargé à part derrière `equipeGuard` (app.routes.ts) ; chaque page reste chargée à la demande. */
export const routes: Routes = [
  {
    path: '',
    component: Coquille,
    children: [
      { path: '', loadComponent: () => import('./tableau').then((m) => m.TableauEquipe) },
      { path: 'relecture', loadComponent: () => import('./relecture').then((m) => m.Relecture) },
      { path: 'annonces/:ref', loadComponent: () => import('./annonce-equipe').then((m) => m.PageAnnonceEquipe) },
      { path: 'signalements', loadComponent: () => import('./signalements').then((m) => m.Signalements) },
      { path: 'utilisateurs', loadComponent: () => import('./utilisateurs').then((m) => m.Utilisateurs) },
      { path: 'membres', canActivate: [superAdminGuard], loadComponent: () => import('./membres').then((m) => m.Membres) },
    ],
  },
];
