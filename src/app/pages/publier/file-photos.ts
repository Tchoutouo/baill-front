import { computed, inject, Injectable, OnDestroy, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ErreurApi, erreurDepuis, estIntrouvable } from '../../api/erreurs';
import { Photo } from '../../api/modeles';
import { PhotosApi } from '../../api/photos.api';
import { plusPetite } from '../../regles/images';
import { PhotoGardee } from './brouillon';
import { ErreurPhoto, REDUIRE_PHOTO } from './reduire';

export type EtatPhoto = 'reduction' | 'envoi' | 'traitement' | 'prete' | 'echec' | 'disparue';

export interface ElementPhoto {
  id: string;
  /** L'URL de l'aperçu : le JPEG réduit, ou la plus petite taille du serveur pour un brouillon ; vide avant la réduction. */
  apercu: string;
  etat: EtatPhoto;
  pourcentage: number;
  photo: Photo | null;
  /** L'heure où le serveur a reçu la photo, en millisecondes ; null avant. */
  recue: number | null;
  erreur: string | null;
  /** Vrai si le JPEG réduit est encore en mémoire et qu'un nouvel envoi a une chance de passer. */
  reessayable: boolean;
}

export const MAX_PHOTOS = 12;
const ENVOIS_SIMULTANES = 2;
/** Le back efface au bout de 24 heures les photos jamais rattachées à une annonce. */
const RELIRE_APRES = 24 * 60 * 60 * 1000;
const NOM_FICHIER = 'photo.jpg';
/**
 * Une photo encore en traitement (le worker la prépare, en production) : relue toutes les 2 s, 30 fois au plus (une
 * minute), pour que l'aperçu et la couverture la montrent dès qu'elle est prête. Au-delà, l'envoi de l'annonce attend
 * le serveur (409).
 */
const SUIVI_MS = 2000;
const SUIVI_MAX = 30;

const tropDePhotos = () => $localize`:@@photos.trop:12 photos au maximum.`;
const formatRefuse = () =>
  $localize`:@@photos.format:Ce format de photo n'est pas pris en charge. Choisissez une photo JPEG ou PNG.`;
const tropPetite = () => $localize`:@@photos.petite:Cette photo est trop petite\u00a0: il faut au moins 400 pixels de large.`;
const traitementEchoue = () =>
  $localize`:@@photos.echec:Cette photo n'a pas pu être traitée. Retirez-la ou choisissez-en une autre.`;
const tropDEnvois = () => $localize`:@@photos.tropDEnvois:Trop de photos envoyées. Réessayez dans un moment.`;
const interrompu = () => $localize`:@@photos.interrompu:Envoi interrompu. Touchez pour réessayer.`;
const disparue = () => $localize`:@@photos.disparue:Cette photo n'est plus sur nos serveurs. Ajoutez-la de nouveau.`;

/** Ce que l'interface ne voit pas : le fichier à réduire, le JPEG réduit gardé pour un nouvel essai, l'aperçu à libérer. */
interface Interne {
  fichier: File | null;
  blob: Blob | null;
  apercuLocal: string | null;
}

const envoyee = (e: ElementPhoto): boolean => e.etat === 'traitement' || e.etat === 'prete';

function selonStatut(photo: Photo): Pick<ElementPhoto, 'etat' | 'erreur'> {
  switch (photo.status) {
    case 'prete':
      return { etat: 'prete', erreur: null };
    case 'en_cours':
      return { etat: 'traitement', erreur: null };
    default:
      return { etat: 'echec', erreur: traitementEchoue() };
  }
}

function echecEnvoi(e: ErreurApi): Pick<ElementPhoto, 'etat' | 'erreur' | 'reessayable'> {
  if (e.statut === 422) {
    // Le même JPEG serait refusé de nouveau.
    return { etat: 'echec', erreur: Object.values(e.champs).flat()[0] ?? e.message, reessayable: false };
  }
  return { etat: 'echec', erreur: e.statut === 429 ? tropDEnvois() : interrompu(), reessayable: true };
}

/**
 * Les photos d'une annonce en préparation : réduites une à une sur le téléphone, envoyées deux à la fois
 * pendant que la personne continue. Fourni par la page qui s'en sert.
 */
@Injectable()
export class FilePhotos implements OnDestroy {
  private readonly api = inject(PhotosApi);
  private readonly reduire = inject(REDUIRE_PHOTO);

  private readonly liste = signal<ElementPhoto[]>([]);
  private readonly erreurDeFile = signal<string | null>(null);
  private readonly internes = new Map<string, Interne>();
  private readonly envois = new Map<string, Subscription>();
  private readonly lectures = new Map<string, Subscription>();
  private readonly suivis = new Map<string, ReturnType<typeof setTimeout>>();
  private aReduire: string[] = [];
  private aEnvoyer: string[] = [];
  private reductionEnCours = false;
  private compteur = 0;

  readonly elements = this.liste.asReadonly();
  /** « 12 photos au maximum. » quand le dernier ajout a dépassé la limite. */
  readonly erreurFile = this.erreurDeFile.asReadonly();
  /** Les jetons des photos envoyées, dans l'ordre : le premier est la couverture. */
  readonly tokens = computed(() => this.photosEnvoyees(this.liste()).map((p) => p.token));
  /** Au moins une photo, et toutes envoyées : l'annonce peut partir. */
  readonly pretesAEnvoyer = computed(() => this.liste().length > 0 && this.liste().every(envoyee));
  readonly enCours = computed(() => this.liste().filter((e) => e.etat === 'reduction' || e.etat === 'envoi').length);
  readonly enErreur = computed(() => this.liste().some((e) => e.etat === 'echec' || e.etat === 'disparue'));

  ajouter(fichiers: File[]): void {
    const place = Math.max(0, MAX_PHOTOS - this.liste().length);
    this.erreurDeFile.set(fichiers.length > place ? tropDePhotos() : null);
    const nouveaux = fichiers.slice(0, place).map((fichier): ElementPhoto => {
      const id = this.nouvelId();
      this.internes.set(id, { fichier, blob: null, apercuLocal: null });
      this.aReduire.push(id);
      return { id, apercu: '', etat: 'reduction', pourcentage: 0, photo: null, recue: null, erreur: null, reessayable: false };
    });
    if (nouveaux.length > 0) {
      this.liste.update((l) => [...l, ...nouveaux]);
      void this.reduireSuivante();
    }
  }

  /** Renvoie le JPEG réduit gardé en mémoire ; sans effet après un rechargement de la page. */
  reessayer(id: string): void {
    const element = this.liste().find((e) => e.id === id);
    if (element?.etat !== 'echec' || !element.reessayable || !this.internes.get(id)?.blob) {
      return;
    }
    this.modifier(id, { etat: 'envoi', pourcentage: 0, erreur: null });
    this.aEnvoyer.push(id);
    this.envoyerSuivantes();
  }

  /** Retire la photo : l'envoi en cours est annulé et l'aperçu libéré. */
  retirer(id: string): void {
    this.annuler(id);
    this.liste.update((l) => l.filter((e) => e.id !== id));
    this.erreurDeFile.set(null);
    this.envoyerSuivantes();
  }

  mettreEnPremier(id: string): void {
    this.deplacer(id, 0);
  }

  deplacer(id: string, index: number): void {
    this.liste.update((l) => {
      const depart = l.findIndex((e) => e.id === id);
      if (depart < 0) {
        return l;
      }
      const copie = [...l];
      const [element] = copie.splice(depart, 1);
      copie.splice(Math.max(0, Math.min(index, copie.length)), 0, element);
      return copie;
    });
  }

  /**
   * Reprend les photos d'un brouillon (`depuis` : l'heure du brouillon, en millisecondes, pour les photos gardées sans
   * leur heure de réception). Relit celles qui ne sont pas prêtes, et celles reçues il y a plus de 24 heures : le
   * serveur a pu les effacer.
   */
  restaurer(photos: PhotoGardee[], depuis: number): void {
    this.annulerTout();
    const maintenant = Date.now();
    const elements = photos.slice(0, MAX_PHOTOS).map(
      ({ recue, ...photo }): ElementPhoto => ({
        id: this.nouvelId(),
        apercu: plusPetite(photo.sizes) ?? '',
        ...selonStatut(photo),
        pourcentage: 100,
        photo,
        recue: recue ?? depuis,
        reessayable: false,
      }),
    );
    this.liste.set(elements);
    this.erreurDeFile.set(null);
    for (const element of elements) {
      const ancienne = maintenant - (element.recue ?? depuis) > RELIRE_APRES;
      if (element.photo && (ancienne || element.photo.status !== 'prete')) {
        this.relire(element.id, element.photo.token);
      }
    }
  }

  /** Après un refus de l'annonce (422 photos_introuvables) : ces photos ne sont plus sur le serveur. */
  marquerDisparues(tokens: string[]): void {
    const perdus = new Set(tokens);
    this.liste.update((l) =>
      l.map((e) =>
        e.photo && perdus.has(e.photo.token) ? { ...e, etat: 'disparue', erreur: disparue(), reessayable: false } : e,
      ),
    );
  }

  /** Les photos envoyées, dans l'ordre, avec leur heure de réception, pour le brouillon. */
  photos(): PhotoGardee[] {
    return this.liste().flatMap((e) => (envoyee(e) && e.photo ? [e.recue === null ? e.photo : { ...e.photo, recue: e.recue }] : []));
  }

  ngOnDestroy(): void {
    this.annulerTout();
  }

  private photosEnvoyees(liste: ElementPhoto[]): Photo[] {
    return liste.flatMap((e) => (envoyee(e) && e.photo ? [e.photo] : []));
  }

  private nouvelId(): string {
    return `photo-${++this.compteur}`;
  }

  private modifier(id: string, changements: Partial<ElementPhoto>): void {
    this.liste.update((l) => l.map((e) => (e.id === id ? { ...e, ...changements } : e)));
  }

  /** Une réduction à la fois : chacune occupe le processeur et la mémoire d'un téléphone modeste. */
  private async reduireSuivante(): Promise<void> {
    if (this.reductionEnCours) {
      return;
    }
    const id = this.aReduire.shift();
    if (id === undefined) {
      return;
    }
    const fichier = this.internes.get(id)?.fichier;
    if (fichier) {
      this.reductionEnCours = true;
      try {
        const blob = await this.reduire(fichier);
        this.reduite(id, blob);
      } catch (e) {
        if (this.internes.has(id)) {
          const message = e instanceof ErreurPhoto && e.raison === 'petite' ? tropPetite() : formatRefuse();
          this.modifier(id, { etat: 'echec', erreur: message, reessayable: false });
        }
      } finally {
        this.reductionEnCours = false;
      }
    }
    void this.reduireSuivante();
  }

  private reduite(id: string, blob: Blob): void {
    const interne = this.internes.get(id);
    if (!interne) {
      // Retirée pendant la réduction.
      return;
    }
    interne.fichier = null;
    interne.blob = blob;
    interne.apercuLocal = URL.createObjectURL(blob);
    this.modifier(id, { etat: 'envoi', apercu: interne.apercuLocal, pourcentage: 0 });
    this.aEnvoyer.push(id);
    this.envoyerSuivantes();
  }

  private envoyerSuivantes(): void {
    while (this.envois.size < ENVOIS_SIMULTANES) {
      const id = this.aEnvoyer.shift();
      if (id === undefined) {
        return;
      }
      const blob = this.internes.get(id)?.blob;
      if (blob) {
        this.lancerEnvoi(id, blob);
      }
    }
  }

  private lancerEnvoi(id: string, blob: Blob): void {
    let fini = false;
    const finir = () => {
      if (!fini) {
        fini = true;
        this.envois.delete(id);
        this.envoyerSuivantes();
      }
    };
    this.modifier(id, { etat: 'envoi', pourcentage: 0, erreur: null, reessayable: false });
    const abonnement = this.api.envoyer(blob, NOM_FICHIER).subscribe({
      next: (envoi) => {
        if (envoi.etat === 'progression') {
          this.modifier(id, { pourcentage: envoi.pourcentage });
        } else {
          this.modifier(id, { ...selonStatut(envoi.photo), photo: envoi.photo, recue: Date.now(), pourcentage: 100 });
          if (envoi.photo.status === 'en_cours') {
            this.suivre(id, envoi.photo.token, 1);
          }
          finir();
        }
      },
      error: (e: unknown) => {
        this.modifier(id, echecEnvoi(erreurDepuis(e)));
        finir();
      },
      complete: finir,
    });
    if (!fini) {
      this.envois.set(id, abonnement);
    }
  }

  /** Relit la photo dans SUIVI_MS ; `essai` est le numéro de cette relecture. */
  private suivre(id: string, token: string, essai: number): void {
    if (essai > SUIVI_MAX) {
      return;
    }
    this.suivis.set(
      id,
      setTimeout(() => {
        this.suivis.delete(id);
        this.relire(id, token, essai);
      }, SUIVI_MS),
    );
  }

  /** `essai` : le numéro de la relecture quand elle suit un traitement en cours (0 : relecture d'un brouillon). */
  private relire(id: string, token: string, essai = 0): void {
    const abonnement = this.api.lire(token).subscribe({
      next: (photo) => {
        const apercu = this.liste().find((e) => e.id === id)?.apercu || (plusPetite(photo.sizes) ?? '');
        this.modifier(id, { ...selonStatut(photo), photo, apercu });
        if (photo.status === 'en_cours') {
          this.suivre(id, token, essai + 1);
        }
      },
      error: (e: unknown) => {
        this.lectures.delete(id);
        // Sans réseau, la photo garde son état : l'envoi de l'annonce dira si elle manque.
        if (estIntrouvable(erreurDepuis(e))) {
          this.modifier(id, { etat: 'disparue', erreur: disparue(), reessayable: false });
        }
      },
      complete: () => this.lectures.delete(id),
    });
    if (!abonnement.closed) {
      this.lectures.set(id, abonnement);
    }
  }

  private annuler(id: string): void {
    clearTimeout(this.suivis.get(id));
    this.suivis.delete(id);
    this.envois.get(id)?.unsubscribe();
    this.envois.delete(id);
    this.lectures.get(id)?.unsubscribe();
    this.lectures.delete(id);
    this.aReduire = this.aReduire.filter((x) => x !== id);
    this.aEnvoyer = this.aEnvoyer.filter((x) => x !== id);
    const apercu = this.internes.get(id)?.apercuLocal;
    if (apercu) {
      URL.revokeObjectURL(apercu);
    }
    this.internes.delete(id);
  }

  private annulerTout(): void {
    for (const id of new Set([...this.internes.keys(), ...this.envois.keys(), ...this.lectures.keys(), ...this.suivis.keys()])) {
      this.annuler(id);
    }
    this.aReduire = [];
    this.aEnvoyer = [];
  }
}
