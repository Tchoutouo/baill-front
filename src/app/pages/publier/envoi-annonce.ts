import { computed, linkedSignal, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { FieldTree, TreeValidationResult } from '@angular/forms/signals';
import { filter, firstValueFrom } from 'rxjs';
import { ErreurApi, estIndisponible } from '../../api/erreurs';
import { champDuModele, champsVisibles, Etape, ETAPES, etapeDe, ModeleAnnonce } from '../../regles/annonce-form';
import { FilePhotos } from './file-photos';

/** Le message au-dessus du bouton d'envoi. */
export interface Alerte {
  texte: string;
  /** Avec le bouton « Revoir les photos ». */
  revoirPhotos: boolean;
}

export const auMoinsUnePhoto = () => $localize`:@@publier.auMoinsUnePhoto:Ajoutez au moins une photo.`;
const photoEchouee = () => $localize`:@@publier.photoEchouee:Une photo n'a pas pu être envoyée : réessayez-la ou retirez-la.`;

/**
 * L'envoi d'une annonce, le même pour Publier et Modifier : les photos attendues jusqu'à la dernière, les refus de l'API
 * rangés sous leurs champs, et le premier champ en faute. `aller` ouvre une étape (ou un onglet) et y met le focus ;
 * `coupure` est le message d'un envoi qui n'a pas abouti. À créer dans le contexte d'injection de la page.
 */
export function envoiAnnonce(
  f: FieldTree<ModeleAnnonce>,
  photos: FilePhotos,
  aller: (etape: Etape, versLaFaute?: boolean) => void,
  coupure: () => string,
) {
  /** Sous les photos : « Ajoutez au moins une photo. » ou un refus du serveur ; effacé dès qu'on ajoute ou retire une photo. */
  const erreurPhotos = linkedSignal<number, string | null>({
    source: () => photos.elements().length,
    computation: () => null,
  });
  const alerte = signal<Alerte | null>(null);
  const attentePhotos = signal(false);
  /** Où en sont les photos au moment d'envoyer. */
  const etatPhotos = computed<'pretes' | 'erreur' | 'vide' | 'attente'>(() => {
    if (photos.enErreur()) {
      return 'erreur';
    }
    if (photos.elements().length === 0) {
      return 'vide';
    }
    return photos.pretesAEnvoyer() ? 'pretes' : 'attente';
  });
  const etatPhotos$ = toObservable(etatPhotos);

  /** Attend que toutes les photos soient envoyées ; s'arrête dès qu'une échoue ou qu'il n'en reste plus. */
  async function attendrePhotos(): Promise<'pretes' | 'erreur' | 'vide' | 'quitte'> {
    const actuel = etatPhotos();
    if (actuel !== 'attente') {
      return actuel;
    }
    attentePhotos.set(true);
    try {
      // L'état relu à chaque fois : la dernière valeur émise peut dater d'avant un ajout.
      await firstValueFrom(etatPhotos$.pipe(filter(() => etatPhotos() !== 'attente')));
      const fin = etatPhotos();
      return fin === 'attente' ? 'quitte' : fin;
    } catch {
      // La page a été quittée pendant l'attente.
      return 'quitte';
    } finally {
      attentePhotos.set(false);
    }
  }

  return {
    erreurPhotos,
    alerte,
    attentePhotos: attentePhotos.asReadonly(),

    /** Vrai une fois toutes les photos sur le serveur ; sinon la page dit pourquoi (aucune photo, une en échec). */
    async photosPretes(): Promise<boolean> {
      if (photos.elements().length === 0) {
        erreurPhotos.set(auMoinsUnePhoto());
        aller(2);
        return false;
      }
      const etat = await attendrePhotos();
      // « vide » : la dernière photo a été retirée pendant l'attente.
      if (etat === 'vide') {
        erreurPhotos.set(auMoinsUnePhoto());
        aller(2);
      } else if (etat === 'erreur') {
        alerte.set({ texte: photoEchouee(), revoirPhotos: true });
      }
      return etat === 'pretes';
    },

    /** Un refus de l'API : les messages vont sous leurs champs, et la page ouvre la première étape concernée. */
    refus(e: ErreurApi): TreeValidationResult {
      if (e.statut === 422 && e.code === 'photos_introuvables') {
        const tokens = e.donnees['tokens'];
        photos.marquerDisparues(Array.isArray(tokens) ? tokens.filter((t): t is string => typeof t === 'string') : []);
        aller(2);
        return null;
      }
      const parChamp = Object.entries(e.champs).filter(([, messages]) => messages.length > 0);
      if (e.statut !== 422 || parChamp.length === 0) {
        alerte.set({ texte: estIndisponible(e) || !e.message ? coupure() : e.message, revoirPhotos: false });
        return null;
      }
      const erreurs: { kind: string; message: string; fieldTree: FieldTree<unknown> }[] = [];
      const autres: string[] = [];
      let etape: Etape = 5;
      for (const [nom, messages] of parChamp) {
        const champ = champDuModele(f, nom);
        etape = Math.min(etape, etapeDe(nom)) as Etape;
        if (champ) {
          erreurs.push({ kind: 'serveur', message: messages[0], fieldTree: champ });
        } else if (etapeDe(nom) === 2) {
          erreurPhotos.set(messages[0]);
        } else {
          autres.push(messages[0]);
        }
      }
      if (autres.length > 0) {
        alerte.set({ texte: autres.join(' '), revoirPhotos: false });
      }
      // submit() pose ces erreurs au retour de l'action : le focus attend le rendu de l'étape.
      aller(etape, true);
      return erreurs;
    },

    /** Le formulaire est incomplet : la page ouvre la première étape en faute, focus sur son premier champ. */
    allerAuPremierChampEnFaute(): void {
      for (const etape of ETAPES) {
        if (etape === 2 ? photos.elements().length === 0 : champsVisibles(f, etape).some((c) => c().invalid())) {
          if (etape === 2) {
            erreurPhotos.set(auMoinsUnePhoto());
          }
          aller(etape, true);
          return;
        }
      }
    },
  };
}
