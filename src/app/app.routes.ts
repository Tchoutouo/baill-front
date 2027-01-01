import { Routes } from '@angular/router';
import { connecteGuard, equipeGuard } from './commun/gardes';
import { villeQuartierMatcher } from './regles/villes';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil) },
  { path: 'recherche', loadComponent: () => import('./pages/recherche/recherche').then((m) => m.Recherche) },
  { path: 'annonce/:ref', loadComponent: () => import('./pages/fiche/fiche').then((m) => m.Fiche) },
  { path: 'annonce/:ref/:slug', loadComponent: () => import('./pages/fiche/fiche').then((m) => m.Fiche) },
  { path: 'favoris', loadComponent: () => import('./pages/favoris/favoris').then((m) => m.Favoris) },
  { path: 'comment-ca-marche', loadComponent: () => import('./pages/simples/comment-ca-marche').then((m) => m.CommentCaMarche) },
  { path: 'conditions', loadComponent: () => import('./pages/simples/conditions').then((m) => m.Conditions) },
  { path: 'confidentialite', loadComponent: () => import('./pages/simples/confidentialite').then((m) => m.Confidentialite) },
  { path: 'connexion', loadComponent: () => import('./pages/connexion/connexion').then((m) => m.Connexion) },
  {
    path: 'mot-de-passe/nouveau',
    loadComponent: () => import('./pages/mot-de-passe/nouveau-mot-de-passe').then((m) => m.NouveauMotDePasse),
  },
  { path: 'email/:id/:hash', loadComponent: () => import('./pages/email/confirmation-email').then((m) => m.ConfirmationEmail) },
  { path: 'compte', canActivate: [connecteGuard], loadComponent: () => import('./pages/compte/compte').then((m) => m.Compte) },
  {
    path: 'compte/annonces',
    canActivate: [connecteGuard],
    loadComponent: () => import('./pages/mes-annonces/mes-annonces').then((m) => m.MesAnnonces),
  },
  {
    path: 'compte/annonces/:ref',
    canActivate: [connecteGuard],
    loadComponent: () => import('./pages/mes-annonces/modifier').then((m) => m.ModifierAnnonce),
  },
  // Sans garde : on remplit l'annonce avant d'avoir un compte, le numéro est vérifié à l'envoi.
  { path: 'publier', loadComponent: () => import('./pages/publier/publier').then((m) => m.Publier) },
  // Le lien du SMS de confirmation : le jeton suffit, sans compte.
  { path: 'c/:token', loadComponent: () => import('./pages/confirmation/confirmation').then((m) => m.Confirmation) },
  // Admins et super admins ; « Équipe » (membres) pour le super admin seulement.
  { path: 'equipe', canActivate: [equipeGuard], loadChildren: () => import('./pages/equipe/equipe.routes').then((m) => m.routes) },
  // /douala/akwa, /yaounde/melen : après les routes fixes, que les slugs réservés protègent aussi.
  { matcher: villeQuartierMatcher, loadComponent: () => import('./pages/quartier/quartier').then((m) => m.QuartierPage) },
  { path: '**', loadComponent: () => import('./pages/introuvable/introuvable').then((m) => m.Introuvable) },
];
