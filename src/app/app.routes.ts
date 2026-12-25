import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil) },
  { path: 'recherche', loadComponent: () => import('./pages/recherche/recherche').then((m) => m.Recherche) },
  { path: 'annonce/:ref', loadComponent: () => import('./pages/fiche/fiche').then((m) => m.Fiche) },
  { path: 'annonce/:ref/:slug', loadComponent: () => import('./pages/fiche/fiche').then((m) => m.Fiche) },
  { path: 'favoris', loadComponent: () => import('./pages/favoris/favoris').then((m) => m.Favoris) },
  { path: 'yaounde/:quartier', loadComponent: () => import('./pages/quartier/quartier').then((m) => m.QuartierPage) },
  { path: 'comment-ca-marche', loadComponent: () => import('./pages/simples/comment-ca-marche').then((m) => m.CommentCaMarche) },
  { path: 'conditions', loadComponent: () => import('./pages/simples/conditions').then((m) => m.Conditions) },
  { path: 'confidentialite', loadComponent: () => import('./pages/simples/confidentialite').then((m) => m.Confidentialite) },
  { path: '**', loadComponent: () => import('./pages/introuvable/introuvable').then((m) => m.Introuvable) },
];
