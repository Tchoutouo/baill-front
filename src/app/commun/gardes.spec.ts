import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Role, User } from '../api/modeles';
import { connecteGuard, equipeGuard, superAdminGuard } from './gardes';
import { SessionService } from './session.service';

describe('gardes', () => {
  let utilisateur: User | null;

  beforeEach(() => {
    utilisateur = null;
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionService, useValue: { verifierSession: vi.fn(async () => utilisateur) } }],
    });
  });

  function avec(role: Role): void {
    utilisateur = { id: 1, phone: '+237699123456', first_name: 'Brice', last_name: 'Talla', email: null, email_verified: false, role, locale: 'fr', created_at: null };
  }

  /** Le résultat de la garde : true, ou l'adresse de redirection. */
  async function resultat(garde: CanActivateFn, url: string): Promise<boolean | string> {
    const r = await TestBed.runInInjectionContext(() => garde({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
    if (r instanceof UrlTree) {
      return TestBed.inject(Router).serializeUrl(r);
    }
    if (typeof r !== 'boolean') {
      throw new Error('Résultat inattendu');
    }
    return r;
  }

  it('sans session : vers la connexion', async () => {
    expect(await resultat(connecteGuard, '/compte/annonces')).toBe('/connexion?retour=%2Fcompte%2Fannonces');
    expect(await resultat(equipeGuard, '/equipe')).toBe('/connexion?retour=%2Fequipe');
    expect(await resultat(superAdminGuard, '/equipe/membres')).toBe('/connexion?retour=%2Fequipe%2Fmembres');
  });

  it('avec session : on passe', async () => {
    avec('annonceur');
    expect(await resultat(connecteGuard, '/compte')).toBe(true);
  });

  it('équipe seulement', async () => {
    avec('annonceur');
    expect(await resultat(equipeGuard, '/equipe')).toBe('/');
    avec('admin');
    expect(await resultat(equipeGuard, '/equipe')).toBe(true);
    expect(await resultat(superAdminGuard, '/equipe/membres')).toBe('/equipe');
    avec('super_admin');
    expect(await resultat(equipeGuard, '/equipe')).toBe(true);
    expect(await resultat(superAdminGuard, '/equipe/membres')).toBe(true);
  });
});
