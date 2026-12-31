import { inject, Injectable } from '@angular/core';
import { Fiche } from '../api/modeles';
import { Stockage } from '../api/stockage';
import { NOM_VILLE_PAR_DEFAUT, VILLE_PAR_DEFAUT } from '../regles/villes';

const CLE = 'bn.hors-ligne';
const MAXIMUM = 10;

/**
 * Les dernières fiches ouvertes, gardées sur le téléphone (bn.hors-ligne), la plus récente en tête,
 * pour les relire sans connexion. Sur le serveur, Stockage ne lit ni n'écrit rien.
 */
@Injectable({ providedIn: 'root' })
export class HorsLigneService {
  private readonly stockage = inject(Stockage);

  /** En tête, sans doublon, 10 au plus ; si le quota est plein, la plus ancienne part et l'écriture recommence. */
  garder(fiche: Fiche): void {
    let liste = [fiche, ...this.liste().filter((f) => f.reference !== fiche.reference)].slice(0, MAXIMUM);
    while (liste.length > 0 && !this.stockage.ecrire(CLE, liste)) {
      liste = liste.slice(0, -1);
    }
  }

  lire(ref: string): Fiche | null {
    const cherchee = ref.toUpperCase();
    return this.liste().find((f) => f.reference.toUpperCase() === cherchee) ?? null;
  }

  liste(): Fiche[] {
    const brut = this.stockage.lire<unknown>(CLE, []);
    return Array.isArray(brut) ? brut.filter(estFiche).slice(0, MAXIMUM).map(completer) : [];
  }
}

/**
 * Une copie gardée avant les villes n'a ni `ville` ni statut de quartier : elle était forcément à Yaoundé, dans un
 * quartier de la liste. La fiche lit les deux sans précaution.
 */
function completer(f: Fiche): Fiche {
  const ancienne = f as Fiche & { ville?: Fiche['ville']; quartier: Partial<Pick<Fiche['quartier'], 'status'>> };
  return {
    ...f,
    ville: ancienne.ville ?? { slug: VILLE_PAR_DEFAUT, name: NOM_VILLE_PAR_DEFAUT },
    quartier: { ...f.quartier, status: ancienne.quartier.status ?? 'valide' },
  };
}

/** Une copie abîmée, ou d'un ancien format, ne doit pas casser la page : on vérifie ce que la fiche lit sans précaution. */
function estFiche(x: unknown): x is Fiche {
  if (typeof x !== 'object' || x === null) {
    return false;
  }
  const f = x as Record<string, unknown>;
  const objet = (v: unknown) => typeof v === 'object' && v !== null;
  return (
    typeof f['reference'] === 'string' &&
    typeof f['slug'] === 'string' &&
    typeof f['title'] === 'string' &&
    objet(f['quartier']) &&
    Array.isArray(f['photos']) &&
    Array.isArray(f['equipments']) &&
    objet(f['publisher_info'])
  );
}
