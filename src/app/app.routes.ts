import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil) },
  { path: 'recherche', loadComponent: () => import('./pages/recherche/recherche').then((m) => m.Recherche) },
  { path: '**', loadComponent: () => import('./pages/introuvable/introuvable').then((m) => m.Introuvable) },
];
