import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../api/auth.api';
import { erreurDepuis } from '../api/erreurs';
import { User } from '../api/modeles';
import { Stockage } from '../api/stockage';

/** « 1 » quand une session a été ouverte sur ce téléphone : sans elle, inutile de demander /moi. */
const CLE = 'bn.session';

/**
 * Qui est connecté. La session elle-même est un cookie que la page ne lit pas : ce service la vérifie une fois
 * par chargement, dans le navigateur, et garde l'utilisateur.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthApi);
  private readonly stockage = inject(Stockage);
  private readonly router = inject(Router);
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly etat = signal<User | null>(null);
  private verification: Promise<User | null> | null = null;

  readonly utilisateur = this.etat.asReadonly();
  readonly estEquipe = computed(() => {
    const role = this.etat()?.role;
    return role === 'admin' || role === 'super_admin';
  });
  readonly estSuperAdmin = computed(() => this.etat()?.role === 'super_admin');

  /** Une seule vérification à la fois, et une seule par chargement ; un échec du réseau sera retenté à l'appel suivant. */
  verifierSession(): Promise<User | null> {
    if (!this.navigateur) {
      return Promise.resolve(null);
    }
    this.verification ??= this.charger();
    return this.verification;
  }

  connecte(u: User): void {
    this.etat.set(u);
    this.stockage.ecrire(CLE, 1);
    this.verification = Promise.resolve(u);
  }

  /** L'API a répondu 401 : la session n'existe plus de son côté. Rien à lui demander, on oublie. */
  expiree(): void {
    this.oublier();
  }

  async deconnecter(): Promise<void> {
    try {
      await firstValueFrom(this.auth.deconnexion());
    } catch {
      // Déjà fermée, ou l'API est injoignable : la session est oubliée ici quand même.
    }
    this.oublier();
    await this.router.navigateByUrl('/');
  }

  private async charger(): Promise<User | null> {
    if (this.stockage.lire<unknown>(CLE, null) !== 1) {
      return null;
    }
    try {
      const u = await firstValueFrom(this.auth.moi());
      this.etat.set(u);
      return u;
    } catch (e) {
      if (erreurDepuis(e).statut === 401) {
        this.stockage.retirer(CLE);
      } else {
        this.verification = null;
      }
      return null;
    }
  }

  private oublier(): void {
    this.etat.set(null);
    this.stockage.retirer(CLE);
    this.verification = Promise.resolve(null);
  }
}
