import { RenderMode, ServerRoute } from '@angular/ssr';

// Aucune page pré-rendue au build : elle appellerait l'API pendant la construction.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'recherche', renderMode: RenderMode.Server },
  { path: 'annonce/:ref', renderMode: RenderMode.Server },
  { path: 'annonce/:ref/:slug', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server },
];
