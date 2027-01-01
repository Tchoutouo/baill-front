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
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FieldTree, form, submit, TreeValidationResult } from '@angular/forms/signals';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { defer, filter, firstValueFrom, Observable, retry, Subscription, switchMap, take, throwError, timeout, timer } from 'rxjs';
import { BailleurApi } from '../../api/bailleur.api';
import { erreurDepuis } from '../../api/erreurs';
import { AideIa, Lecture } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { PublicationApi } from '../../api/publication.api';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import {
  champsDepuisModele,
  champsVisibles,
  Etape,
  EtapePublier,
  ETAPES,
  MODELE_VIDE,
  ModeleAnnonce,
  nomQuartierDuModele,
  schemaAnnonce,
  titrePropose,
} from '../../regles/annonce-form';
import { appliquerLecture, CHAMPS_LISIBLES } from '../../regles/lecture';
import { normaliserTelephone, pourSaisie } from '../../regles/telephone';
import { FeuilleNumero, numeroAConfirmer, numeroConfirme } from '../../ui/code-sms/feuille-numero';
import { FeuilleConnexion, identifiantDe } from '../../ui/connexion/feuille-connexion';
import { Icone } from '../../ui/icone/icone';
import { AideGardee, BrouillonService, PhotoGardee } from './brouillon';
import { auMoinsUnePhoto, envoiAnnonce } from './envoi-annonce';
import { EtapeAide } from './etape-aide';
import { EtapeContact } from './etape-contact';
import { EtapeDetails, suivreTitre } from './etape-details';
import { EtapeLogement } from './etape-logement';
import { EtapePhotos } from './etape-photos';
import { EtapePrix } from './etape-prix';
import { FilePhotos } from './file-photos';
import { SuiviLecture } from './suivi-lecture';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { VILLE_PAR_DEFAUT } from '../../regles/villes';

/** Le délai sans changement avant d'écrire le brouillon. */
const PAUSE_BROUILLON = 500;

interface EtatBrouillon {
  etape: EtapePublier;
  modele: ModeleAnnonce;
  photos: PhotoGardee[];
  aide: AideGardee | null;
}

/** Un formulaire vide ; une nouvelle annonce part de la ville retenue. */
export function modeleVide(ville: string = VILLE_PAR_DEFAUT): ModeleAnnonce {
  return { ...MODELE_VIDE, ville, equipments: [] };
}

/** Rien de saisi : pas de brouillon à garder. Un texte ou une photo à l'étape d'aide en est un. */
function estVide(e: EtatBrouillon): boolean {
  // Dans une ville sans liste de quartiers, le champ du nom s'ouvre vide (`quartier_propose: ''`) : rien n'est saisi.
  const modele = e.modele.quartier_propose === '' ? { ...e.modele, quartier_propose: null } : e.modele;
  return e.etape <= 1 && e.photos.length === 0 && e.aide === null && JSON.stringify(modele) === JSON.stringify(modeleVide(e.modele.ville));
}

const SANS_AIDE: AideIa = { lecture: false, voix: false, whatsapp: null };

/** Une demande de lecture : les 25 s de l'IA côté serveur, plus la lecture des fichiers. L'attente des envois n'y compte pas. */
const DELAI_LECTURE = 28_000;
/** Une photo encore en traitement côté serveur (409) : une nouvelle demande toutes les 2 s, 10 fois au plus. */
const REPRISE_PHOTOS = 2_000;
const REPRISES_PHOTOS = 10;

/** En tête de l'étape 1 après une lecture : le nombre de champs remplis, ou l'échec. */
/**
 * Le bandeau après une lecture : le compte des champs remplis, ou pourquoi rien n'a été rempli (photos non lues,
 * message non lu, rien de plus à remplir, photos disparues du serveur).
 */
type Bandeau = { remplis: number } | 'echec' | 'echecMessage' | 'rien' | 'disparues';

const coupure = () =>
  $localize`:@@publier.coupure:L'annonce n'a pas pu être envoyée. Vérifiez votre connexion\u00a0: rien n'est perdu, réessayez.`;

/**
 * Publier une annonce, en cinq étapes, avec ou sans compte : le brouillon reste sur le téléphone, les photos partent
 * pendant que la personne continue ; le compte ne se crée qu'au moment de l'envoi, et le numéro WhatsApp se confirme
 * alors par SMS, une fois par compte.
 */
@Component({
  selector: 'bn-publier',
  imports: [Icone, FeuilleConnexion, FeuilleNumero, EtapeAide, EtapeLogement, EtapePhotos, EtapePrix, EtapeDetails, EtapeContact],
  providers: [FilePhotos, SuiviLecture],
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
  protected readonly suivi = inject(SuiviLecture);
  private readonly publication = inject(PublicationApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly brouillons = inject(BrouillonService);
  private readonly api = inject(BailleurApi);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly brouillon = this.brouillons.lire();
  protected readonly etapes = ETAPES;
  /**
   * null tant que la page attend de savoir si l'aide est disponible (« Un instant… ») : sans brouillon, ou avec un
   * brouillon à l'étape d'aide. Un brouillon à l'étape 1 à 5 s'ouvre à son étape sans attendre.
   */
  protected readonly etape = signal<EtapePublier | null>(this.brouillon?.etape || null);
  /** Ce que l'aide peut faire ; rien tant que le serveur n'a pas répondu, ou s'il ne répond pas en 3 s. */
  protected readonly dispo = signal<AideIa>(SANS_AIDE);
  /** Une des cinq étapes du formulaire, avec son numéro, sa barre de progression et sa barre du bas. */
  protected readonly auFormulaire = computed(() => (this.etape() ?? 0) >= 1);
  protected readonly numeroEtape = computed(() => this.etape() ?? 0);
  protected readonly lectureEnCours = signal(false);
  protected readonly bandeau = signal<Bandeau | null>(null);
  /** Tout bandeau sauf le compte des champs : la teinte d'avertissement. */
  protected readonly bandeauSansCompte = computed(() => typeof this.bandeau() === 'string');
  private lecture: Subscription | null = null;
  private readonly elementsPhotos = toObservable(this.photos.elements);
  private readonly villeChoisie = inject(VilleChoisie);
  private readonly modele = signal<ModeleAnnonce>(this.brouillon?.modele ?? modeleVide(this.villeChoisie.slug()));
  protected readonly f = form(this.modele, schemaAnnonce);
  /** Le modèle déjà vu : un champ lisible qui change ensuite, sans venir de l'aide, perd sa marque « À vérifier ». */
  private modeleConnu = this.modele();

  /** « Votre brouillon a été retrouvé. », jusqu'à l'étape suivante ou « Recommencer ». */
  protected readonly retrouve = signal(this.brouillon !== null);
  /** Un brouillon est gardé sur ce téléphone. */
  protected readonly garde = signal(this.brouillon !== null);
  private readonly envoi = envoiAnnonce(this.f, this.photos, (etape, versLaFaute) => this.aller(etape, versLaFaute), coupure);
  /** Sous les photos : « Ajoutez au moins une photo. » ou un refus du serveur. */
  protected readonly erreurPhotos = this.envoi.erreurPhotos;
  /** Au-dessus du bouton d'envoi. */
  protected readonly alerte = this.envoi.alerte;
  protected readonly attentePhotos = this.envoi.attentePhotos;

  protected readonly couverture = computed(() => {
    const premiere = this.photos.elements()[0];
    return premiere?.etat === 'prete' ? premiere.photo : null;
  });
  /** Le numéro WhatsApp de l'annonce au format +237… : il pré-remplit la création du compte, puis se confirme. */
  private readonly numeroWhatsapp = computed(() => normaliserTelephone(this.modele().whatsapp_phone));

  private readonly feuilleConnexion = viewChild.required(FeuilleConnexion);
  private readonly feuilleNumero = viewChild.required(FeuilleNumero);
  private aEcrire: EtatBrouillon | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** L'annonce est partie : plus rien n'est écrit. */
  private envoyee = false;

  constructor() {
    inject(Seo).definir({ titre: $localize`:@@entete.publier:Publier une annonce`, chemin: '/publier', indexer: false });
    if (this.brouillon) {
      this.photos.restaurer(this.brouillon.photos, this.brouillon.enregistre);
      this.suivi.restaurer(this.brouillon.aide);
    }
    suivreTitre(this.f);
    this.publication
      .aide()
      .pipe(takeUntilDestroyed())
      .subscribe((aide) => {
        this.dispo.set(aide);
        if (this.etape() === null) {
          this.etape.set(aide.lecture ? 0 : 1);
        }
      });
    effect(() => {
      const modele = this.modele();
      untracked(() => this.oublierMarquesTouchees(modele));
    });
    // Une ville gardée (ou d'un brouillon) que la liste ne connaît plus, fermée depuis : l'annonce part de Yaoundé,
    // que l'API acceptera, sans quartier de l'autre ville.
    effect(() => {
      const villes = this.referentiel.villes();
      const ville = this.modele().ville;
      if (villes.length > 0 && !villes.some((v) => v.slug === ville)) {
        untracked(() => this.modele.update((m) => ({ ...m, ville: VILLE_PAR_DEFAUT, quartier: null, quartier_propose: null })));
      }
    });

    // Le brouillon, 500 ms après le dernier changement du modèle, des photos envoyées ou de l'étape. La première
    // lecture est l'état de départ : rien de neuf à écrire.
    let depart = true;
    effect(() => {
      const etape = this.etape();
      const etat: EtatBrouillon | null =
        etape === null ? null : { etape, modele: this.modele(), photos: this.photos.photos(), aide: this.suivi.etat() };
      if (depart) {
        depart = false;
        return;
      }
      if (etat !== null) {
        untracked(() => this.programmer(etat));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      // Une réponse arrivée après le départ ne touche plus une page détruite.
      this.lecture?.unsubscribe();
      this.ecrireMaintenant();
    });
  }

  protected valider(e: Event): void {
    e.preventDefault();
    const etape = this.etape();
    if (etape === null || etape === 0) {
      return;
    }
    if (etape < 5) {
      this.continuer();
    } else {
      void this.envoyer();
    }
  }

  /** Marque les champs de l'étape ; s'il en manque un, le focus y va et la page reste là. */
  protected continuer(): void {
    this.alerte.set(null);
    // Le bandeau de la lecture a été vu : il part au premier « Continuer », même si un champ manque.
    this.bandeau.set(null);
    const etape = this.etape();
    if (etape === null || etape === 0) {
      return;
    }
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
    // L'étape est valide : la personne a vu ses champs, leurs marques tombent.
    this.suivi.effacerEtape(etape);
    this.aller((etape + 1) as Etape);
  }

  /** L'étape d'avant ; de l'étape 1, l'écran d'aide s'il est disponible ; de l'écran d'aide, l'accueil. */
  protected retour(): void {
    this.alerte.set(null);
    const etape = this.etape();
    if (etape === null || etape === 0 || (etape === 1 && !this.dispo().lecture)) {
      void this.router.navigateByUrl('/');
    } else {
      this.aller((etape - 1) as EtapePublier);
    }
  }

  /**
   * « Remplir mon annonce » : attend les photos en route, envoie les prêtes et le message, puis pose la lecture dans le
   * formulaire sans écraser ce que la personne a touché. En échec, l'étape 1 avec un bandeau : rien n'est perdu.
   */
  protected remplir(): void {
    if (this.lectureEnCours()) {
      return;
    }
    this.lectureEnCours.set(true);
    const texte = this.suivi.texte().trim();
    let avecPhotos = false;
    // Les photos en route d'abord (sans délai : un envoi finit toujours, envoyé ou en échec). Une photo envoyée mais
    // encore en traitement sur le serveur part avec les autres : le serveur répond 409 tant qu'il ne l'a pas finie.
    this.lecture = this.elementsPhotos
      .pipe(
        filter((elements) => elements.every((e) => e.etat !== 'reduction' && e.etat !== 'envoi')),
        take(1),
        switchMap((elements) => {
          const tokens = elements.flatMap((e) => ((e.etat === 'prete' || e.etat === 'traitement') && e.photo ? [e.photo.token] : []));
          avecPhotos = tokens.length > 0;
          return tokens.length === 0 && texte === '' ? throwError(() => new Error('Rien à lire.')) : this.lire(tokens, texte);
        }),
      )
      .subscribe({
        next: (lecture) => this.poserLecture(lecture, avecPhotos),
        error: (e) => {
          const erreur = erreurDepuis(e);
          if (erreur.statut === 422 && erreur.code === 'photos_introuvables') {
            // Le serveur n'a plus ces photos : elles sont marquées dans la grille, comme à l'envoi de l'annonce.
            const tokens = erreur.donnees['tokens'];
            this.photos.marquerDisparues(Array.isArray(tokens) ? tokens.filter((t): t is string => typeof t === 'string') : []);
            this.finirLecture('disparues');
          } else {
            this.finirLecture(avecPhotos ? 'echec' : 'echecMessage');
          }
        },
      });
  }

  /** « Annuler » pendant la lecture : on reste à l'écran d'aide, rien n'a changé. */
  protected annulerLecture(): void {
    this.lecture?.unsubscribe();
    this.lecture = null;
    this.lectureEnCours.set(false);
  }

  /** Une demande de lecture, reprise tant que le serveur traite encore une photo ; chaque demande a son délai. */
  private lire(tokens: string[], texte: string): Observable<Lecture> {
    const ville = this.modele().ville;
    return defer(() => this.publication.lire(tokens, texte, ville).pipe(timeout({ first: DELAI_LECTURE }))).pipe(
      retry({
        count: REPRISES_PHOTOS,
        delay: (e) => {
          const erreur = erreurDepuis(e);
          return erreur.statut === 409 && erreur.code === 'photos_en_cours' ? timer(REPRISE_PHOTOS) : throwError(() => e);
        },
      }),
    );
  }

  private poserLecture(lecture: Lecture, avecPhotos: boolean): void {
    const avant = this.modele();
    const titreAuto = titrePropose(avant.type, avant.furnished, nomQuartierDuModele(avant, (v, s) => this.referentiel.nomQuartier(v, s)));
    const r = appliquerLecture(avant, lecture, this.suivi.marques(), titreAuto);
    let marques = r.marques;
    // La couverture proposée passe en premier, sauf si la personne a choisi la sienne.
    const couverture = lecture.couverture === null ? undefined : this.photos.elements().find((e) => e.photo?.token === lecture.couverture);
    if (couverture && !this.suivi.couvertureChoisie()) {
      this.photos.mettreEnPremier(couverture.id);
      marques = { ...marques, couverture: lecture.couverture };
    }
    // Le modèle et les marques ensemble : ce changement-là ne vient pas de la personne, il n'efface aucune marque.
    this.modeleConnu = r.modele;
    this.modele.set(r.modele);
    this.suivi.marques.set(marques);
    // Une photo gardée malgré une alerte (« Garder ») n'est plus signalée.
    this.suivi.alertes.set(lecture.alertes.filter((a) => !this.suivi.gardees().includes(a.photo)));
    if (r.remplis > 0) {
      this.suivi.utilisee.set(true);
    }
    // L'IA n'a pas répondu sur des photos : elles n'ont pas été regardées (ni vérifiées), la conception le dit (5.5).
    this.finirLecture(
      avecPhotos && !lecture.ia ? 'echec' : r.remplis > 0 ? { remplis: r.remplis } : lecture.ia ? 'rien' : 'echecMessage',
    );
  }

  private finirLecture(bandeau: Bandeau): void {
    this.lecture = null;
    this.lectureEnCours.set(false);
    this.aller(1);
    this.bandeau.set(bandeau);
  }

  /** « Remplir moi-même » : le formulaire, comme avant le projet 2. */
  protected aLaMain(): void {
    this.aller(1);
  }

  protected revoirPhotos(): void {
    this.alerte.set(null);
    this.aller(2);
  }

  /** Efface le brouillon, les photos et tout ce qui a été saisi. */
  protected recommencer(): void {
    this.annulerLecture();
    this.aEcrire = null;
    clearTimeout(this.minuterie);
    this.brouillons.effacer();
    this.f().reset(modeleVide(this.villeChoisie.slug()));
    this.photos.restaurer([], Date.now());
    this.suivi.vider();
    this.erreurPhotos.set(null);
    this.alerte.set(null);
    this.garde.set(false);
    this.aller(this.dispo().lecture ? 0 : 1);
  }

  protected async envoyer(): Promise<void> {
    if (this.f().submitting()) {
      return;
    }
    this.alerte.set(null);
    await submit(this.f, {
      action: () => this.publier(),
      onInvalid: () => this.envoi.allerAuPremierChampEnFaute(),
    });
  }

  /** La page passe en arrière-plan ou se ferme : le brouillon en attente est écrit tout de suite. */
  protected quitte(fermeture = false): void {
    if (fermeture || this.document.visibilityState === 'hidden') {
      this.ecrireMaintenant();
    }
  }

  private async publier(): Promise<TreeValidationResult> {
    this.ecrireMaintenant();
    if (!(await this.envoi.photosPretes())) {
      return null;
    }
    const numero = this.numeroWhatsapp();
    // Sans session : la feuille propose de créer un compte, le numéro WhatsApp de l'annonce déjà tapé.
    const compte =
      this.session.utilisateur() ??
      (await this.session.verifierSession()) ??
      (await this.feuilleConnexion().demander({ mode: 'inscription', identifiant: pourSaisie(numero) }));
    if (compte === null) {
      return null;
    }
    // Un numéro WhatsApp se confirme par SMS, une fois par compte, avant la première annonce qui le porte.
    if (numero !== null && !numeroConfirme(compte, numero) && !(await this.feuilleNumero().confirmer(numero))) {
      return null;
    }
    // Les mêmes champs jusqu'au bout, même s'il faut se reconnecter ou confirmer le numéro en route.
    const champs = {
      ...champsDepuisModele(this.modele(), this.photos.tokens()),
      source: this.suivi.utilisee() ? ('assistant' as const) : ('formulaire' as const),
    };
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
        const aConfirmer = numeroAConfirmer(erreur);
        if (aConfirmer !== null) {
          // Le serveur ne voit pas ce numéro confirmé pour ce compte (confirmé sous un autre) : la feuille, puis le même envoi.
          if (!(await this.feuilleNumero().confirmer(aConfirmer))) {
            return null;
          }
          continue;
        }
        if (erreur.statut !== 401) {
          return this.envoi.refus(erreur);
        }
        // La session a expiré entre-temps : la connexion, le numéro ou l'email du compte déjà tapé, puis le même envoi.
        const identifiant = identifiantDe(this.session.utilisateur());
        this.session.expiree();
        if (!(await this.feuilleConnexion().demander({ identifiant }))) {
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

  /** Change d'étape ; le focus va au titre de l'étape, ou au premier champ en faute. */
  private aller(etape: EtapePublier, versLaFaute = false): void {
    if (etape !== this.etape()) {
      this.retrouve.set(false);
      this.bandeau.set(null);
    }
    this.etape.set(etape);
    afterNextRender(
      () => {
        const enFaute = versLaFaute && etape !== 0 ? this.champsVisibles(etape).find((c) => c().invalid()) : undefined;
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

  /** Chaque champ lisible modifié perd sa marque ; un équipement coché ou décoché, celle de son code. */
  private oublierMarquesTouchees(modele: ModeleAnnonce): void {
    const avant = this.modeleConnu;
    this.modeleConnu = modele;
    if (avant === modele) {
      return;
    }
    for (const champ of CHAMPS_LISIBLES) {
      if (champ !== 'equipments') {
        if (avant[champ] !== modele[champ]) {
          this.suivi.effacer(champ);
        }
        continue;
      }
      const coches = new Set(modele.equipments);
      const avaient = new Set(avant.equipments);
      for (const code of new Set([...coches, ...avaient])) {
        if (avaient.has(code) && !coches.has(code)) {
          this.suivi.retirerEquipement(code);
        } else if (coches.has(code) && !avaient.has(code)) {
          this.suivi.remettreEquipement(code);
        }
      }
    }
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
    this.garde.set(this.brouillons.ecrire({ version: 3, enregistre: Date.now(), ...etat }));
  }
}
