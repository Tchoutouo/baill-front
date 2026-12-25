import { RenderMode, ServerRoute } from '@angular/ssr';

// Aucune page pré-rendue au build : elle appellerait l'API pendant la construction.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'recherche', renderMode: RenderMode.Server },
  { path: 'annonce/:ref', renderMode: RenderMode.Server },
  { path: 'annonce/:ref/:slug', renderMode: RenderMode.Server },
  // Les favoris sont sur le téléphone : le serveur n'a rien à rendre.
  { path: 'favoris', renderMode: RenderMode.Client },
  { path: 'yaounde/:quartier', renderMode: RenderMode.Server },
  { path: 'comment-ca-marche', renderMode: RenderMode.Server },
  { path: 'conditions', renderMode: RenderMode.Server },
  { path: 'confidentialite', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server },
];
