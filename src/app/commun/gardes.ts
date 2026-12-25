import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { User } from '../api/modeles';
import { SessionService } from './session.service';

/** L'utilisateur, ou la page de connexion qui ramènera à l'adresse demandée. */
async function connecteOuConnexion(url: string): Promise<User | UrlTree> {
  const session = inject(SessionService);
  const router = inject(Router);
  const u = await session.verifierSession();
  return u ?? router.createUrlTree(['/connexion'], { queryParams: { retour: url } });
}

export const connecteGuard: CanActivateFn = async (_route, state) => {
  const r = await connecteOuConnexion(state.url);
  return r instanceof UrlTree ? r : true;
};

export const equipeGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const r = await connecteOuConnexion(state.url);
  if (r instanceof UrlTree) {
    return r;
  }
  return r.role === 'admin' || r.role === 'super_admin' ? true : router.createUrlTree(['/']);
};

export const superAdminGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const r = await connecteOuConnexion(state.url);
  if (r instanceof UrlTree) {
    return r;
  }
  return r.role === 'super_admin' ? true : router.createUrlTree(['/equipe']);
};
