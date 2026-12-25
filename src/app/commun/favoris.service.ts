import { inject, Injectable, signal } from '@angular/core';
import { Stockage } from '../api/stockage';

const CLE = 'bn.favoris';
/** La limite de GET /annonces/lot. */
const MAXIMUM = 50;

/**
 * Les favoris, gardés sur le téléphone (bn.favoris), le plus récent en tête.
 * Si l'écriture échoue (mode privé, quota plein), la liste en mémoire reste juste. Sur le serveur, elle est vide.
 */
@Injectable({ providedIn: 'root' })
export class FavorisService {
  private readonly stockage = inject(Stockage);
  private readonly liste = signal<string[]>(this.relire());

  readonly refs = this.liste.asReadonly();

  estFavori(ref: string): boolean {
    return this.liste().includes(ref);
  }

  /** Ajoute en tête ou retire ; au-delà de 50, les plus anciens partent. */
  basculer(ref: string): void {
    const actuelle = this.liste();
    this.garder(actuelle.includes(ref) ? actuelle.filter((r) => r !== ref) : [ref, ...actuelle].slice(0, MAXIMUM));
  }

  /** Garde seulement les références encore en ligne ; renvoie le nombre de retirées. */
  synchroniser(enLigne: string[]): number {
    const toujours = new Set(enLigne);
    const actuelle = this.liste();
    const reste = actuelle.filter((r) => toujours.has(r));
    if (reste.length !== actuelle.length) {
      this.garder(reste);
    }
    return actuelle.length - reste.length;
  }

  private garder(liste: string[]): void {
    this.liste.set(liste);
    this.stockage.ecrire(CLE, liste);
  }

  private relire(): string[] {
    const brut = this.stockage.lire<unknown>(CLE, []);
    return Array.isArray(brut) ? brut.filter((r): r is string => typeof r === 'string').slice(0, MAXIMUM) : [];
  }
}
