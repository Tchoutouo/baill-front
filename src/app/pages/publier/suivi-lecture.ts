import { Injectable, signal } from '@angular/core';
import { AlertePhoto, SourceChamp } from '../../api/modeles';
import { Etape } from '../../regles/annonce-form';
import {
  ChampLisible,
  equipementRemis,
  equipementRetire,
  Marques,
  MARQUES_VIDES,
  marquesVides,
  sansMarque,
  sansMarqueEquipement,
  sansMarquesEtape,
} from '../../regles/lecture';
import { AideGardee } from './brouillon';

/**
 * Ce que l'aide à la publication a laissé sur la page Publier : le message, les marques « À vérifier », les alertes
 * des photos, et si l'aide a servi. Fourni par la page, lu par les étapes.
 */
@Injectable()
export class SuiviLecture {
  readonly texte = signal('');
  readonly marques = signal<Marques>(MARQUES_VIDES);
  readonly alertes = signal<AlertePhoto[]>([]);
  readonly utilisee = signal(false);
  /** La couverture a été choisie à la main : une nouvelle lecture ne la change plus. */
  readonly couvertureChoisie = signal(false);
  /** Les photos gardées malgré une alerte (« Garder ») : une nouvelle lecture ne les signale plus. */
  readonly gardees = signal<string[]>([]);

  source(champ: ChampLisible): SourceChamp | null {
    return champ === 'equipments' ? null : (this.marques().champs[champ] ?? null);
  }

  sourceEquipement(code: string): SourceChamp | null {
    return this.marques().equipements[code] ?? null;
  }

  couvertureMarquee(token: string): boolean {
    return this.marques().couverture === token;
  }

  effacer(champ: ChampLisible): void {
    this.marques.update((m) => sansMarque(m, champ));
  }

  effacerEquipement(code: string): void {
    this.marques.update((m) => sansMarqueEquipement(m, code));
  }

  /** Un équipement décoché par la personne (voir equipementRetire). */
  retirerEquipement(code: string): void {
    this.marques.update((m) => equipementRetire(m, code));
  }

  /** Un équipement coché par la personne (voir equipementRemis). */
  remettreEquipement(code: string): void {
    this.marques.update((m) => equipementRemis(m, code));
  }

  effacerEtape(etape: Etape): void {
    this.marques.update((m) => sansMarquesEtape(m, etape));
  }

  effacerCouverture(): void {
    this.marques.update((m) => (m.couverture === null ? m : { ...m, couverture: null }));
  }

  /** La photo est retirée : ses alertes partent avec elle, et elle n'est plus la couverture proposée. */
  oublierPhoto(token: string): void {
    this.alertes.update((liste) => liste.filter((a) => a.photo !== token));
    if (this.couvertureMarquee(token)) {
      this.effacerCouverture();
    }
  }

  /** « Mettre en premier » : la personne choisit la couverture ; celle de l'aide n'est plus à vérifier. */
  choisirCouverture(): void {
    this.effacerCouverture();
    this.couvertureChoisie.set(true);
  }

  /** « Garder » : la photo reste, ses alertes partent. */
  garderPhoto(token: string): void {
    this.alertes.update((liste) => liste.filter((a) => a.photo !== token));
    this.gardees.update((l) => (l.includes(token) ? l : [...l, token]));
  }

  restaurer(aide: AideGardee | null): void {
    this.texte.set(aide?.texte ?? '');
    this.marques.set(aide?.marques ?? MARQUES_VIDES);
    this.alertes.set(aide?.alertes ?? []);
    this.utilisee.set(aide?.utilisee ?? false);
    this.couvertureChoisie.set(aide?.couvertureChoisie ?? false);
    this.gardees.set(aide?.gardees ?? []);
  }

  /** Ce que le brouillon garde ; null quand l'aide n'a rien laissé. */
  etat(): AideGardee | null {
    const aide: AideGardee = {
      texte: this.texte(),
      marques: this.marques(),
      alertes: this.alertes(),
      utilisee: this.utilisee(),
      couvertureChoisie: this.couvertureChoisie(),
      gardees: this.gardees(),
    };
    const vide =
      aide.texte === '' &&
      marquesVides(aide.marques) &&
      aide.alertes.length === 0 &&
      !aide.utilisee &&
      !aide.couvertureChoisie &&
      aide.gardees.length === 0;
    return vide ? null : aide;
  }

  vider(): void {
    this.restaurer(null);
  }
}
