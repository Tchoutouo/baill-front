import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AuthApi } from '../api/auth.api';
import { ErreurApi } from '../api/erreurs';
import { User } from '../api/modeles';
import { SessionService } from './session.service';

const brice: User = {
  id: 7,
  phone: '+237699123456',
  first_name: 'Brice',
  last_name: 'Talla',
  email: null,
  email_verified: false,
  role: 'annonceur',
  locale: 'fr',
  created_at: null,
};

describe('SessionService', () => {
  let moi: ReturnType<typeof vi.fn<() => Observable<User>>>;
  let deconnexion: ReturnType<typeof vi.fn<() => Observable<void>>>;

  function creer(plateforme = 'browser'): SessionService {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthApi, useValue: { moi, deconnexion } },
        { provide: PLATFORM_ID, useValue: plateforme },
      ],
    });
    return TestBed.inject(SessionService);
  }

  beforeEach(() => {
    localStorage.clear();
    moi = vi.fn(() => of(brice));
    deconnexion = vi.fn(() => of(undefined));
  });
  afterEach(() => localStorage.clear());

  it('sans bn.session : aucun appel', async () => {
    const session = creer();
    expect(await session.verifierSession()).toBeNull();
    expect(moi).not.toHaveBeenCalled();
    expect(session.utilisateur()).toBeNull();
  });

  it("avec bn.session : /moi, et l'utilisateur", async () => {
    localStorage.setItem('bn.session', '1');
    const session = creer();
    expect(await session.verifierSession()).toEqual(brice);
    expect(moi).toHaveBeenCalledTimes(1);
    expect(session.utilisateur()).toEqual(brice);
    expect(session.estEquipe()).toBe(false);
    expect(session.estSuperAdmin()).toBe(false);
  });

  it('401 : bn.session effacé', async () => {
    localStorage.setItem('bn.session', '1');
    moi.mockReturnValue(throwError(() => new ErreurApi(401, null, 'Unauthenticated.')));
    const session = creer();
    expect(await session.verifierSession()).toBeNull();
    expect(localStorage.getItem('bn.session')).toBeNull();
    expect(session.utilisateur()).toBeNull();
  });

  it('autre échec : null, bn.session gardé, et un nouvel essai au prochain appel', async () => {
    localStorage.setItem('bn.session', '1');
    moi.mockReturnValueOnce(throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable.")));
    const session = creer();
    expect(await session.verifierSession()).toBeNull();
    expect(localStorage.getItem('bn.session')).toBe('1');

    expect(await session.verifierSession()).toEqual(brice);
    expect(moi).toHaveBeenCalledTimes(2);
  });

  it('un seul appel pour deux vérifications simultanées', async () => {
    localStorage.setItem('bn.session', '1');
    const reponse = new Subject<User>();
    moi.mockReturnValue(reponse);
    const session = creer();
    const a = session.verifierSession();
    const b = session.verifierSession();
    reponse.next(brice);
    reponse.complete();
    expect(await a).toEqual(brice);
    expect(await b).toEqual(brice);
    expect(await session.verifierSession()).toEqual(brice);
    expect(moi).toHaveBeenCalledTimes(1);
  });

  it('connecte : utilisateur, bn.session et rôles, sans appel ensuite', async () => {
    const session = creer();
    session.connecte({ ...brice, role: 'admin' });
    expect(localStorage.getItem('bn.session')).toBe('1');
    expect(session.utilisateur()?.first_name).toBe('Brice');
    expect(session.estEquipe()).toBe(true);
    expect(session.estSuperAdmin()).toBe(false);
    expect(await session.verifierSession()).toEqual({ ...brice, role: 'admin' });
    expect(moi).not.toHaveBeenCalled();

    session.connecte({ ...brice, role: 'super_admin' });
    expect(session.estEquipe()).toBe(true);
    expect(session.estSuperAdmin()).toBe(true);
  });

  it("déconnexion : retour à l'accueil", async () => {
    const session = creer();
    const aller = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    session.connecte(brice);
    await session.deconnecter();
    expect(deconnexion).toHaveBeenCalledTimes(1);
    expect(session.utilisateur()).toBeNull();
    expect(localStorage.getItem('bn.session')).toBeNull();
    expect(await session.verifierSession()).toBeNull();
    expect(aller).toHaveBeenCalledWith('/');
  });

  it("déconnexion : l'échec de l'API n'empêche rien", async () => {
    deconnexion.mockReturnValue(throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable.")));
    const session = creer();
    const aller = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    session.connecte(brice);
    await session.deconnecter();
    expect(session.utilisateur()).toBeNull();
    expect(localStorage.getItem('bn.session')).toBeNull();
    expect(aller).toHaveBeenCalledWith('/');
  });

  it("session expirée : oubliée sans appel, et sans revenir à l'accueil", async () => {
    const session = creer();
    const aller = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    session.connecte(brice);
    session.expiree();
    expect(session.utilisateur()).toBeNull();
    expect(localStorage.getItem('bn.session')).toBeNull();
    expect(await session.verifierSession()).toBeNull();
    expect(deconnexion).not.toHaveBeenCalled();
    expect(moi).not.toHaveBeenCalled();
    expect(aller).not.toHaveBeenCalled();
  });

  it('sur le serveur : null, sans appel', async () => {
    localStorage.setItem('bn.session', '1');
    const session = creer('server');
    expect(await session.verifierSession()).toBeNull();
    expect(moi).not.toHaveBeenCalled();
  });
});
