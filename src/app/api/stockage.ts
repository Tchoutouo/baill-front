import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';

/**
 * localStorage et sessionStorage en JSON, sans jamais lever d'erreur.
 * Sur le serveur, rien n'est lu ni écrit.
 */
@Injectable({ providedIn: 'root' })
export class Stockage {
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));

  lire<T>(cle: string, defaut: T): T {
    return this.lireDans(this.zone('local'), cle, defaut);
  }

  /** Faux si le quota est plein ou le stockage absent. */
  ecrire(cle: string, valeur: unknown): boolean {
    return this.ecrireDans(this.zone('local'), cle, valeur);
  }

  retirer(cle: string): void {
    this.retirerDans(this.zone('local'), cle);
  }

  lireSession<T>(cle: string, defaut: T): T {
    return this.lireDans(this.zone('session'), cle, defaut);
  }

  ecrireSession(cle: string, valeur: unknown): boolean {
    return this.ecrireDans(this.zone('session'), cle, valeur);
  }

  retirerSession(cle: string): void {
    this.retirerDans(this.zone('session'), cle);
  }

  /** Le stockage du navigateur ; null sur le serveur ou s'il est interdit (lire localStorage peut lever une erreur). */
  private zone(quelle: 'local' | 'session'): Storage | null {
    if (!this.navigateur) {
      return null;
    }
    try {
      return quelle === 'local' ? localStorage : sessionStorage;
    } catch {
      return null;
    }
  }

  private lireDans<T>(zone: Storage | null, cle: string, defaut: T): T {
    try {
      const brut = zone?.getItem(cle);
      return brut == null ? defaut : (JSON.parse(brut) as T);
    } catch {
      return defaut;
    }
  }

  private ecrireDans(zone: Storage | null, cle: string, valeur: unknown): boolean {
    if (zone === null) {
      return false;
    }
    try {
      zone.setItem(cle, JSON.stringify(valeur));
      return true;
    } catch {
      return false;
    }
  }

  private retirerDans(zone: Storage | null, cle: string): void {
    try {
      zone?.removeItem(cle);
    } catch {
      // Stockage interdit : rien à retirer.
    }
  }
}
