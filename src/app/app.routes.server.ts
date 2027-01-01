import { RenderMode, ServerRoute } from '@angular/ssr';

// Aucune page pré-rendue au build : elle appellerait l'API pendant la construction.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'recherche', renderMode: RenderMode.Server },
  { path: 'annonce/:ref', renderMode: RenderMode.Server },
  { path: 'annonce/:ref/:slug', renderMode: RenderMode.Server },
  // Les favoris sont sur le téléphone : le serveur n'a rien à rendre.
  { path: 'favoris', renderMode: RenderMode.Client },
  { path: 'comment-ca-marche', renderMode: RenderMode.Server },
  { path: 'conditions', renderMode: RenderMode.Server },
  { path: 'confidentialite', renderMode: RenderMode.Server },
  // Connexion et compte dépendent du cookie de session, que seul le navigateur envoie à l'API.
  { path: 'connexion', renderMode: RenderMode.Client },
  // Les liens reçus par email agissent sur le compte : jamais pendant un rendu serveur.
  { path: 'mot-de-passe/nouveau', renderMode: RenderMode.Client },
  { path: 'email/:id/:hash', renderMode: RenderMode.Client },
  { path: 'compte', renderMode: RenderMode.Client },
  { path: 'compte/annonces', renderMode: RenderMode.Client },
  { path: 'compte/annonces/:ref', renderMode: RenderMode.Client },
  // Le brouillon est sur le téléphone : le serveur n'a rien à rendre.
  { path: 'publier', renderMode: RenderMode.Client },
  // Le lien de confirmation agit sur l'annonce : jamais pendant un rendu serveur, qu'un robot pourrait déclencher.
  { path: 'c/:token', renderMode: RenderMode.Client },
  // L'espace équipe dépend du cookie de session, comme le compte.
  { path: 'equipe', renderMode: RenderMode.Client },
  { path: 'equipe/relecture', renderMode: RenderMode.Client },
  { path: 'equipe/annonces/:ref', renderMode: RenderMode.Client },
  { path: 'equipe/signalements', renderMode: RenderMode.Client },
  { path: 'equipe/quartiers', renderMode: RenderMode.Client },
  { path: 'equipe/utilisateurs', renderMode: RenderMode.Client },
  { path: 'equipe/membres', renderMode: RenderMode.Client },
  // Les pages de quartier (/{ville}/{quartier}, route à matcher) et la page introuvable.
  { path: '**', renderMode: RenderMode.Server },
];
