import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '**', loadComponent: () => import('./pages/introuvable/introuvable').then((m) => m.Introuvable) },
];
