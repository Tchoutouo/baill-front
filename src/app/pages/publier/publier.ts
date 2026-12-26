import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { FieldTree, form, submit, TreeValidationResult } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { BailleurApi } from '../../api/bailleur.api';
import { ErreurApi, erreurDepuis, estIndisponible } from '../../api/erreurs';
import { Photo } from '../../api/modeles';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import {
  champDuModele,
  champsDepuisModele,
  champsVisibles,
  Etape,
  ETAPES,
  etapeDe,
  MODELE_VIDE,
  ModeleAnnonce,
  schemaAnnonce,
} from '../../regles/annonce-form';
import { normaliserTelephone } from '../../regles/telephone';
import { CodeSms } from '../../ui/code-sms/code-sms';
import { Feuille } from '../../ui/feuille/feuille';
import { Icone } from '../../ui/icone/icone';
import { BrouillonService } from './brouillon';
import { EtapeContact } from './etape-contact';
import { EtapeDetails, suivreTitre } from './etape-details';
import { EtapeLogement } from './etape-logement';
import { EtapePhotos } from './etape-photos';
import { EtapePrix } from './etape-prix';
import { FilePhotos } from './file-photos';

/** Le délai sans changement avant d'écrire le brouillon. */
const PAUSE_BROUILLON = 500;

interface EtatBrouillon {
  etape: Etape;
  modele: ModeleAnnonce;
  photos: Photo[];
}

interface Alerte {
  texte: string;
  /** Avec le bouton « Revoir les photos ». */
  revoirPhotos: boolean;
}

export function modeleVide(): ModeleAnnonce {
  return { ...MODELE_VIDE, equipments: [] };
}

/** Rien de saisi : pas de brouillon à garder. */
function estVide(e: EtatBrouillon): boolean {
  return e.etape === 1 && e.photos.length === 0 && JSON.stringify(e.modele) === JSON.stringify(modeleVide());
}

const auMoinsUnePhoto = () => $localize`:@@publier.auMoinsUnePhoto:Ajoutez au moins une photo.`;
const photoEchouee = () => $localize`:@@publier.photoEchouee:Une photo n'a pas pu être envoyée\u00a0: réessayez-la ou retirez-la.`;
const coupure = () =>
  $localize`:@@publier.coupure:L'annonce n'a pas pu être envoyée. Vérifiez votre connexion\u00a0: rien n'est perdu, réessayez.`;

/**
 * Publier une annonce, en cinq étapes, avec ou sans compte : le brouillon reste sur le téléphone, les photos partent
 * pendant que la personne continue, et le numéro n'est vérifié (code SMS) qu'au moment de l'envoi.
 */
@Component({
  selector: 'bn-publier',
  imports: [Icone, Feuille, CodeSms, EtapeLogement, EtapePhotos, EtapePrix, EtapeDetails, EtapeContact],
  providers: [FilePhotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publier.html',
  styleUrl: './publier.css',
  host: {
    '(document:visibilitychange)': 'quitte()',
    '(window:pagehide)': 'quitte(true)',
  },
})
export class Publier {
  protected readonly photos = inject(FilePhotos);
  private readonly brouillons = inject(BrouillonService);
  private readonly api = inject(BailleurApi);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly brouillon = this.brouillons.lire();
  protected readonly etapes = ETAPES;
  protected readonly etape = signal<Etape>(this.brouillon?.etape ?? 1);
  private readonly modele = signal<ModeleAnnonce>(this.brouillon?.modele ?? modeleVide());
  protected readonly f = form(this.modele, schemaAnnonce);

  /** « Votre brouillon a été retrouvé. », jusqu'à l'étape suivante ou « Recommencer ». */
  protected readonly retrouve = signal(this.brouillon !== null);
  /** Un brouillon est gardé sur ce téléphone. */
  protected readonly garde = signal(this.brouillon !== null);
  /** Sous les photos : « Ajoutez au moins une photo. » ou un refus du serveur ; effacé dès qu'on ajoute ou retire une photo. */
  protected readonly erreurPhotos = linkedSignal<number, string | null>({
    source: () => this.photos.elements().length,
    computation: () => null,
  });
  /** Au-dessus du bouton d'envoi. */
  protected readonly alerte = signal<Alerte | null>(null);
  protected readonly attentePhotos = signal(false);
  protected readonly codeOuvert = signal(false);

  protected readonly couverture = computed(() => {
    const premiere = this.photos.elements()[0];
    return premiere?.etat === 'prete' ? premiere.photo : null;
  });
  /** Le numéro WhatsApp de l'annonce, pour pré-remplir la connexion. */
  protected readonly numeroCode = computed(() => normaliserTelephone(this.modele().whatsapp_phone));

  private readonly feuilleCode = viewChild.required<Feuille>('feuilleCode');
  /** Où en sont les photos au moment d'envoyer. */
  private readonly etatPhotos = computed<'pretes' | 'erreur' | 'vide' | 'attente'>(() => {
    if (this.photos.enErreur()) {
      return 'erreur';
    }
    if (this.photos.elements().length === 0) {
      return 'vide';
    }
    return this.photos.pretesAEnvoyer() ? 'pretes' : 'attente';
  });
  private readonly etatPhotos$ = toObservable(this.etatPhotos);
  private finCode: ((connecte: boolean) => void) | null = null;
  private aEcrire: EtatBrouillon | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** L'annonce est partie : plus rien n'est écrit. */
  private envoyee = false;

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@entete.publier:Publier une annonce`, chemin: '/publier', indexer: false });
    if (this.brouillon) {
      this.photos.restaurer(this.brouillon.photos, this.brouillon.enregistre);
    }
    suivreTitre(this.f);

    // Le brouillon, 500 ms après le dernier changement du modèle, des photos envoyées ou de l'étape. La première
    // lecture est l'état de départ : rien de neuf à écrire.
    let depart = true;
    effect(() => {
      const etat: EtatBrouillon = { etape: this.etape(), modele: this.modele(), photos: this.photos.photos() };
      if (depart) {
        depart = false;
        return;
      }
      untracked(() => this.programmer(etat));
    });
    inject(DestroyRef).onDestroy(() => this.ecrireMaintenant());
  }

  protected valider(e: Event): void {
    e.preventDefault();
    if (this.etape() < 5) {
      this.continuer();
    } else {
      void this.envoyer();
    }
  }

  /** Marque les champs de l'étape ; s'il en manque un, le focus y va et la page reste là. */
  protected continuer(): void {
    this.alerte.set(null);
    const etape = this.etape();
    if (etape === 2) {
      if (this.photos.elements().length === 0) {
        this.erreurPhotos.set(auMoinsUnePhoto());
        return;
      }
      this.erreurPhotos.set(null);
    }
    const champs = this.champsVisibles(etape);
    for (const c of champs) {
      c().markAsTouched();
    }
    const enFaute = champs.find((c) => c().invalid());
    if (enFaute) {
      enFaute().focusBoundControl();
      return;
    }
    this.aller((etape + 1) as Etape);
  }

  protected retour(): void {
    this.alerte.set(null);
    const etape = this.etape();
    if (etape === 1) {
      void this.router.navigateByUrl('/');
    } else {
      this.aller((etape - 1) as Etape);
    }
  }

  protected revoirPhotos(): void {
    this.alerte.set(null);
    this.aller(2);
  }

  /** Efface le brouillon, les photos et tout ce qui a été saisi. */
  protected recommencer(): void {
    this.aEcrire = null;
    clearTimeout(this.minuterie);
    this.brouillons.effacer();
    this.f().reset(modeleVide());
    this.photos.restaurer([], Date.now());
    this.erreurPhotos.set(null);
    this.alerte.set(null);
    this.garde.set(false);
    this.aller(1);
  }

  protected async envoyer(): Promise<void> {
    if (this.f().submitting()) {
      return;
    }
    this.alerte.set(null);
    await submit(this.f, {
      action: () => this.publier(),
      onInvalid: () => this.allerAuPremierChampEnFaute(),
    });
  }

  /** bn-code-sms : la session est ouverte. */
  protected connecte(): void {
    const fin = this.finCode;
    this.finCode = null;
    this.feuilleCode().fermer();
    fin?.(true);
  }

  /** La feuille du code s'est fermée (Échap, « Fermer », le fond, ou après la connexion). */
  protected codeFerme(): void {
    this.codeOuvert.set(false);
    const fin = this.finCode;
    this.finCode = null;
    fin?.(false);
  }

  /** La page passe en arrière-plan ou se ferme : le brouillon en attente est écrit tout de suite. */
  protected quitte(fermeture = false): void {
    if (fermeture || this.document.visibilityState === 'hidden') {
      this.ecrireMaintenant();
    }
  }

  private async publier(): Promise<TreeValidationResult> {
    this.ecrireMaintenant();
    if (this.photos.elements().length === 0) {
      this.erreurPhotos.set(auMoinsUnePhoto());
      this.aller(2);
      return null;
    }
    const photos = await this.attendrePhotos();
    if (photos !== 'pretes') {
      // « vide » : la dernière photo a été retirée pendant l'attente.
      if (photos === 'vide') {
        this.erreurPhotos.set(auMoinsUnePhoto());
        this.aller(2);
      } else if (photos === 'erreur') {
        this.alerte.set({ texte: photoEchouee(), revoirPhotos: true });
      }
      return null;
    }
    if (this.session.utilisateur() === null && (await this.session.verifierSession()) === null && !(await this.demanderCode())) {
      return null;
    }
    // Les mêmes champs jusqu'au bout, même s'il faut redemander le code en route.
    const champs = champsDepuisModele(this.modele(), this.photos.tokens());
    for (;;) {
      try {
        const annonce = await firstValueFrom(this.api.creer(champs));
        this.envoyeeSous(annonce.reference);
        return null;
      } catch (e) {
        const erreur = erreurDepuis(e);
        if (erreur.statut === 422 && erreur.code === 'photos_introuvables') {
          // Un envoi d'avant a pu aboutir sans que sa réponse arrive (connexion coupée, page rechargée) : ses photos sont
          // alors à une annonce du bailleur. C'est elle qu'on montre, au lieu de faire renvoyer les photos pour une seconde.
          const reference = await this.annonceAvecCesPhotos(champs.photos);
          if (reference !== null) {
            this.envoyeeSous(reference);
            return null;
          }
        }
        if (erreur.statut !== 401) {
          return this.refus(erreur);
        }
        // La session a expiré entre-temps : le code, puis le même envoi.
        this.session.expiree();
        if (!(await this.demanderCode())) {
          return null;
        }
      }
    }
  }

  /** L'annonce est chez l'équipe : le brouillon s'efface et « Mes annonces » la montre. */
  private envoyeeSous(reference: string): void {
    this.envoyee = true;
    this.aEcrire = null;
    clearTimeout(this.minuterie);
    this.brouillons.effacer();
    void this.router.navigate(['/compte/annonces'], { queryParams: { envoyee: reference } });
  }

  /** La référence d'une annonce du bailleur qui porte déjà une de ces photos ; null sinon, ou si la liste ne vient pas. */
  private async annonceAvecCesPhotos(tokens: string[]): Promise<string | null> {
    try {
      const annonces = await firstValueFrom(this.api.liste());
      return annonces.find((a) => a.photos.some((p) => tokens.includes(p.token)))?.reference ?? null;
    } catch {
      return null;
    }
  }

  /** Attend que toutes les photos soient envoyées ; s'arrête dès qu'une échoue ou qu'il n'en reste plus. */
  private async attendrePhotos(): Promise<'pretes' | 'erreur' | 'vide' | 'quitte'> {
    const actuel = this.etatPhotos();
    if (actuel !== 'attente') {
      return actuel;
    }
    this.attentePhotos.set(true);
    try {
      // L'état relu à chaque fois : la dernière valeur émise peut dater d'avant un ajout.
      await firstValueFrom(this.etatPhotos$.pipe(filter(() => this.etatPhotos() !== 'attente')));
      const fin = this.etatPhotos();
      return fin === 'attente' ? 'quitte' : fin;
    } catch {
      // La page a été quittée pendant l'attente.
      return 'quitte';
    } finally {
      this.attentePhotos.set(false);
    }
  }

  /** Ouvre la feuille du code ; vrai une fois connecté, faux si elle est fermée avant. */
  private demanderCode(): Promise<boolean> {
    return new Promise((resolve) => {
      this.finCode = resolve;
      this.codeOuvert.set(true);
      this.feuilleCode().ouvrir();
    });
  }

  /** Un refus de l'API : les messages vont sous leurs champs, et la page revient à la première étape concernée. */
  private refus(e: ErreurApi): TreeValidationResult {
    if (e.statut === 422 && e.code === 'photos_introuvables') {
      const tokens = e.donnees['tokens'];
      this.photos.marquerDisparues(Array.isArray(tokens) ? tokens.filter((t): t is string => typeof t === 'string') : []);
      this.aller(2);
      return null;
    }
    const parChamp = Object.entries(e.champs).filter(([, messages]) => messages.length > 0);
    if (e.statut !== 422 || parChamp.length === 0) {
      this.alerte.set({ texte: estIndisponible(e) || !e.message ? coupure() : e.message, revoirPhotos: false });
      return null;
    }
    const erreurs: { kind: string; message: string; fieldTree: FieldTree<unknown> }[] = [];
    const autres: string[] = [];
    let etape: Etape = 5;
    for (const [nom, messages] of parChamp) {
      const champ = this.champ(nom);
      etape = Math.min(etape, etapeDe(nom)) as Etape;
      if (champ) {
        erreurs.push({ kind: 'serveur', message: messages[0], fieldTree: champ });
      } else if (etapeDe(nom) === 2) {
        this.erreurPhotos.set(messages[0]);
      } else {
        autres.push(messages[0]);
      }
    }
    if (autres.length > 0) {
      this.alerte.set({ texte: autres.join(' '), revoirPhotos: false });
    }
    // submit() pose ces erreurs au retour de l'action : le focus attend le rendu de l'étape.
    this.aller(etape, true);
    return erreurs;
  }

  private allerAuPremierChampEnFaute(): void {
    for (const etape of ETAPES) {
      if (etape === 2 ? this.photos.elements().length === 0 : this.champsVisibles(etape).some((c) => c().invalid())) {
        if (etape === 2) {
          this.erreurPhotos.set(auMoinsUnePhoto());
        }
        this.aller(etape, true);
        return;
      }
    }
  }

  /** Change d'étape ; le focus va au titre de l'étape, ou au premier champ en faute. */
  private aller(etape: Etape, versLaFaute = false): void {
    if (etape !== this.etape()) {
      this.retrouve.set(false);
    }
    this.etape.set(etape);
    afterNextRender(
      () => {
        const enFaute = versLaFaute ? this.champsVisibles(etape).find((c) => c().invalid()) : undefined;
        if (enFaute) {
          enFaute().focusBoundControl();
        } else {
          // Le haut de la page, puis le titre de l'étape pour les lecteurs d'écran.
          this.hote.nativeElement.scrollIntoView?.({ block: 'start' });
          this.hote.nativeElement.querySelector<HTMLElement>('.ph2')?.focus({ preventScroll: true });
        }
      },
      { injector: this.injector },
    );
  }

  private champ(nom: string): FieldTree<unknown> | null {
    return champDuModele(this.f, nom);
  }

  private champsVisibles(etape: Etape): FieldTree<unknown>[] {
    return champsVisibles(this.f, etape);
  }

  private programmer(etat: EtatBrouillon): void {
    this.aEcrire = etat;
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.ecrireMaintenant(), PAUSE_BROUILLON);
  }

  private ecrireMaintenant(): void {
    clearTimeout(this.minuterie);
    const etat = this.aEcrire;
    this.aEcrire = null;
    if (etat === null || this.envoyee) {
      return;
    }
    if (estVide(etat)) {
      this.brouillons.effacer();
      this.garde.set(false);
      return;
    }
    // Stockage plein ou refusé : rien n'est gardé, et la page ne le prétend pas.
    this.garde.set(this.brouillons.ecrire({ version: 1, enregistre: Date.now(), ...etat }));
  }
}
