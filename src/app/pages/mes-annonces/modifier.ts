import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { FieldTree, form, submit, TreeValidationResult } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { BailleurApi } from '../../api/bailleur.api';
import { ErreurApi, erreurDepuis, estIndisponible } from '../../api/erreurs';
import { AnnonceBailleur } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import {
  champDuModele,
  champsModifies,
  champsVisibles,
  Etape,
  ETAPES,
  etapeDe,
  ModeleAnnonce,
  modeleDepuisAnnonce,
  schemaAnnonce,
} from '../../regles/annonce-form';
import { FeuilleCode } from '../../ui/code-sms/feuille-code';
import { Icone } from '../../ui/icone/icone';
import { Introuvable } from '../introuvable/introuvable';
import { EtapeContact } from '../publier/etape-contact';
import { EtapeDetails, suivreTitre } from '../publier/etape-details';
import { EtapeLogement } from '../publier/etape-logement';
import { EtapePhotos } from '../publier/etape-photos';
import { EtapePrix } from '../publier/etape-prix';
import { FilePhotos } from '../publier/file-photos';
import { modeleVide } from '../publier/publier';

interface Alerte {
  texte: string;
  /** Avec le bouton « Revoir les photos ». */
  revoirPhotos: boolean;
}

const ONGLETS: readonly { etape: Etape; nom: () => string }[] = [
  { etape: 1, nom: () => $localize`:@@publier.etape1:Le logement` },
  { etape: 2, nom: () => $localize`:@@publier.etape2:Les photos` },
  { etape: 3, nom: () => $localize`:@@publier.etape3:Le prix` },
  { etape: 4, nom: () => $localize`:@@publier.etape4:Les détails` },
  { etape: 5, nom: () => $localize`:@@modifier.contact:Contact` },
];

const auMoinsUnePhoto = () => $localize`:@@publier.auMoinsUnePhoto:Ajoutez au moins une photo.`;
const photoEchouee = () => $localize`:@@publier.photoEchouee:Une photo n'a pas pu être envoyée\u00a0: réessayez-la ou retirez-la.`;
const aucune = () => $localize`:@@modifier.aucune:Aucune modification.`;
const envoyees = () =>
  $localize`:@@modifier.envoyees:Modifications envoyées. Elles seront en ligne après relecture\u00a0; la version actuelle reste visible.`;
const enregistrees = () => $localize`:@@modifier.enregistrees:Modifications enregistrées.`;
const renvoyee = () => $localize`:@@modifier.renvoyee:Annonce renvoyée en relecture.`;
const retiree = () => $localize`:@@modifier.retiree:Cette annonce a été retirée\u00a0: elle ne peut plus être modifiée.`;
const actionImpossible = () => $localize`:@@mesAnnonces.actionImpossible:Cette action n'est pas possible pour cette annonce.`;
const coupure = () =>
  $localize`:@@modifier.coupure:Les modifications n'ont pas pu être envoyées. Vérifiez votre connexion, puis réessayez.`;

/**
 * Modifier une annonce : les cinq étapes de la publication en onglets libres, et seulement les champs changés à
 * l'envoi. Une annonce refusée repart ensuite en relecture.
 */
@Component({
  selector: 'bn-modifier-annonce',
  imports: [RouterLink, Icone, Introuvable, FeuilleCode, EtapeLogement, EtapePhotos, EtapePrix, EtapeDetails, EtapeContact],
  providers: [FilePhotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (etat()) {
      @case ('introuvable') {
        <bn-introuvable />
      }
      @case ('pret') {
        <header class="ptop">
          <div class="ptop-row">
            <a class="b" routerLink="/compte/annonces" aria-label="Mes annonces" i18n-aria-label="@@compte.annonces"><bn-icone nom="i-back" /></a>
            <h1 class="t" i18n="@@modifier.titre">Modifier l'annonce</h1>
            <span class="n">{{ ref() }}</span>
          </div>
          <div class="onglets" role="tablist" aria-label="Parties de l'annonce" i18n-aria-label="@@modifier.parties" (keydown)="clavier($event)">
            @for (o of onglets; track o.etape) {
              <button
                type="button"
                role="tab"
                [id]="'modifier-onglet-' + o.etape"
                aria-controls="modifier-panneau"
                [attr.aria-selected]="onglet() === o.etape"
                [attr.tabindex]="onglet() === o.etape ? 0 : -1"
                (click)="choisir(o.etape)"
              >
                {{ o.nom() }}
              </button>
            }
          </div>
        </header>

        <form id="modifier-panneau" class="pbody" role="tabpanel" novalidate [attr.aria-labelledby]="'modifier-onglet-' + onglet()" (submit)="enregistrer($event)">
          @switch (onglet()) {
            @case (1) {
              <bn-etape-logement [champs]="f" />
            }
            @case (2) {
              <bn-etape-photos [photos]="photos" [erreur]="erreurPhotos()" />
            }
            @case (3) {
              <bn-etape-prix [champs]="f" />
            }
            @case (4) {
              <bn-etape-details [champs]="f" />
            }
            @case (5) {
              <bn-etape-contact [champs]="f" [couverture]="couverture()" [edition]="true" />
            }
          }

          <div class="pbar">
            @if (alerte(); as a) {
              <div class="alerte" role="alert">
                <p>{{ a.texte }}</p>
                @if (a.revoirPhotos) {
                  <button type="button" (click)="revoirPhotos()" i18n="@@publier.revoirPhotos">Revoir les photos</button>
                }
              </div>
            }
            <button type="submit" class="btn-full" [attr.aria-disabled]="f().submitting() ? 'true' : null">
              @if (attentePhotos()) {
                <ng-container i18n="@@publier.envoiPhotos">Envoi des photos… ({{ photos.tokens().length }} sur {{ photos.elements().length }})</ng-container>
              } @else if (f().submitting()) {
                <ng-container i18n="@@modifier.enregistrement">Enregistrement…</ng-container>
              } @else {
                <ng-container i18n="@@modifier.enregistrer">Enregistrer les modifications</ng-container>
              }
            </button>
          </div>
        </form>
      }
      @case ('erreur') {
        <div class="etat-page">
          <p i18n="@@modifier.erreur">L'annonce n'a pas pu être chargée.</p>
          <button type="button" class="reessayer" (click)="recharger()" i18n="@@recherche.reessayer">Réessayer</button>
        </div>
      }
      @default {
        <p class="etat-page" aria-busy="true" i18n="@@fiche.chargement">Chargement de l'annonce…</p>
      }
    }

    <bn-feuille-code />
  `,
  styleUrls: ['../publier/publier.css'],
  styles: `
    /*
     * Les onglets défilent sous le titre quand ils ne tiennent pas sur la largeur. Le suivant dépasse du bord, et une
     * ombre reste du côté où d'autres attendent : les fonds « local » la couvrent une fois au bout.
     */
    .onglets {
      display: flex;
      gap: 2px;
      margin: 10px -14px -12px;
      padding: 0 6px;
      overflow-x: auto;
      scrollbar-width: none;
      background:
        linear-gradient(to right, #fff 40%, rgb(255 255 255 / 0)) left / 28px 100% no-repeat local,
        linear-gradient(to left, #fff 40%, rgb(255 255 255 / 0)) right / 28px 100% no-repeat local,
        radial-gradient(farthest-side at 0 50%, rgb(20 42 30 / 0.2), rgb(20 42 30 / 0)) left / 10px 100% no-repeat scroll,
        radial-gradient(farthest-side at 100% 50%, rgb(20 42 30 / 0.2), rgb(20 42 30 / 0)) right / 10px 100% no-repeat scroll;
    }
    .onglets::-webkit-scrollbar {
      display: none;
    }
    [role='tab'] {
      flex: none;
      min-height: 44px;
      padding: 0 8px;
      border: 0;
      border-bottom: 3px solid transparent;
      background: none;
      color: var(--slate);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      white-space: nowrap;
      cursor: pointer;
    }
    [role='tab'][aria-selected='true'] {
      border-bottom-color: var(--green);
      color: var(--ink);
    }
    [role='tab']:focus-visible {
      outline: 2px solid var(--green);
      outline-offset: -4px;
      border-radius: 8px 8px 0 0;
    }
    .etat-page {
      margin: 48px 16px;
      color: var(--slate);
      font-size: 15px;
      text-align: center;
    }
    .etat-page p {
      margin: 0 0 12px;
    }
    .reessayer {
      min-height: 44px;
      padding: 0 18px;
      border: 1.5px solid var(--green-deep);
      border-radius: 12px;
      background: #fff;
      color: var(--green-deep);
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
  `,
})
export class ModifierAnnonce {
  readonly ref = input.required<string>();

  protected readonly photos = inject(FilePhotos);
  private readonly api = inject(BailleurApi);
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);
  private readonly injector = inject(Injector);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly etat = signal<'chargement' | 'introuvable' | 'erreur' | 'pret'>('chargement');
  protected readonly onglets = ONGLETS;
  protected readonly onglet = signal<Etape>(1);
  private readonly modele = signal<ModeleAnnonce>(modeleVide());
  protected readonly f = form(this.modele, schemaAnnonce);
  /** Sous les photos : « Ajoutez au moins une photo. » ou un refus du serveur ; effacé dès qu'on ajoute ou retire une photo. */
  protected readonly erreurPhotos = linkedSignal<number, string | null>({
    source: () => this.photos.elements().length,
    computation: () => null,
  });
  protected readonly alerte = signal<Alerte | null>(null);
  protected readonly attentePhotos = signal(false);
  protected readonly couverture = computed(() => {
    const premiere = this.photos.elements()[0];
    return premiere?.etat === 'prete' ? premiere.photo : null;
  });

  private readonly feuilleCode = viewChild.required(FeuilleCode);
  /** L'annonce telle qu'elle a été lue, pour ne renvoyer que ce qui change. */
  private annonce: AnnonceBailleur | null = null;
  private avant: ModeleAnnonce = modeleVide();
  private tokensAvant: string[] = [];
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

  constructor() {
    suivreTitre(this.f);
    effect(() => {
      const ref = this.ref();
      untracked(() => {
        this.seo.definir({ titre: $localize`:@@modifier.titre:Modifier l'annonce`, chemin: `/compte/annonces/${ref}`, indexer: false });
        void this.charger(ref);
      });
    });
  }

  protected recharger(): void {
    void this.charger(this.ref());
  }

  /** Un onglet touché ou choisi au clavier. */
  protected choisir(etape: Etape): void {
    this.onglet.set(etape);
    this.hote.nativeElement.querySelector<HTMLElement>(`#modifier-onglet-${etape}`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  /** Les flèches passent d'un onglet à l'autre (en boucle), Début et Fin vont au premier et au dernier. */
  protected clavier(e: KeyboardEvent): void {
    const i = ETAPES.indexOf(this.onglet());
    const n = ETAPES.length;
    const suivant: Record<string, Etape> = {
      ArrowRight: ETAPES[(i + 1) % n],
      ArrowLeft: ETAPES[(i - 1 + n) % n],
      Home: ETAPES[0],
      End: ETAPES[n - 1],
    };
    const etape = suivant[e.key];
    if (etape === undefined) {
      return;
    }
    e.preventDefault();
    this.choisir(etape);
    this.hote.nativeElement.querySelector<HTMLElement>(`#modifier-onglet-${etape}`)?.focus();
  }

  protected revoirPhotos(): void {
    this.alerte.set(null);
    this.aller(2);
  }

  protected async enregistrer(e: Event): Promise<void> {
    e.preventDefault();
    if (this.f().submitting()) {
      return;
    }
    this.alerte.set(null);
    await submit(this.f, {
      action: () => this.envoyer(),
      onInvalid: () => this.allerAuPremierChampEnFaute(),
    });
  }

  private async charger(ref: string): Promise<void> {
    this.etat.set('chargement');
    try {
      const a = await firstValueFrom(this.api.lire(ref));
      if (ref !== this.ref()) {
        return;
      }
      this.annonce = a;
      this.avant = modeleDepuisAnnonce(a);
      this.tokensAvant = a.photos.map((p) => p.token);
      this.f().reset(modeleDepuisAnnonce(a));
      this.photos.restaurer(a.photos, Date.now());
      this.etat.set('pret');
    } catch (e) {
      const erreur = erreurDepuis(e);
      if (erreur.statut === 401) {
        this.session.expiree();
        void this.router.navigateByUrl(`/connexion?retour=${encodeURIComponent(`/compte/annonces/${ref}`)}`);
        return;
      }
      this.etat.set(erreur.statut === 404 ? 'introuvable' : 'erreur');
    }
  }

  private async envoyer(): Promise<TreeValidationResult> {
    const annonce = this.annonce;
    if (annonce === null) {
      return null;
    }
    if (this.photos.elements().length === 0) {
      this.erreurPhotos.set(auMoinsUnePhoto());
      this.aller(2);
      return null;
    }
    const photos = await this.attendrePhotos();
    if (photos !== 'pretes') {
      if (photos === 'vide') {
        this.erreurPhotos.set(auMoinsUnePhoto());
        this.aller(2);
      } else if (photos === 'erreur') {
        this.alerte.set({ texte: photoEchouee(), revoirPhotos: true });
      }
      return null;
    }
    // Les mêmes champs jusqu'au bout, même s'il faut redemander le code en route.
    const champs = champsModifies(this.avant, this.modele(), this.tokensAvant, this.photos.tokens());
    if (Object.keys(champs).length === 0) {
      this.messages.afficher(aucune());
      return null;
    }
    for (;;) {
      try {
        const modifiee = await firstValueFrom(this.api.modifier(annonce.reference, champs));
        let message = modifiee.pending ? envoyees() : enregistrees();
        if (annonce.status === 'refusee') {
          await firstValueFrom(this.api.action(annonce.reference, 'renvoyer'));
          message = renvoyee();
        }
        this.messages.afficher(message);
        void this.router.navigate(['/compte/annonces']);
        return null;
      } catch (e) {
        const erreur = erreurDepuis(e);
        if (erreur.statut !== 401) {
          return this.refus(erreur);
        }
        // Le numéro du compte, lu avant d'oublier la session, pré-remplit la connexion ; puis le même envoi.
        const telephone = this.session.utilisateur()?.phone ?? null;
        this.session.expiree();
        if (!(await this.feuilleCode().demander(telephone))) {
          return null;
        }
      }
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

  /** Un refus de l'API : les messages vont sous leurs champs, et la page ouvre l'onglet du premier. */
  private refus(e: ErreurApi): TreeValidationResult {
    if (e.statut === 404) {
      this.etat.set('introuvable');
      return null;
    }
    if (e.statut === 422 && e.code === 'photos_introuvables') {
      const tokens = e.donnees['tokens'];
      this.photos.marquerDisparues(Array.isArray(tokens) ? tokens.filter((t): t is string => typeof t === 'string') : []);
      this.aller(2);
      return null;
    }
    if (e.statut === 409) {
      this.alerte.set({ texte: e.code === 'annonce_retiree' ? retiree() : actionImpossible(), revoirPhotos: false });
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
      const champ = champDuModele(this.f, nom);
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
    // submit() pose ces erreurs au retour de l'action : le focus attend le rendu de l'onglet.
    this.aller(etape, true);
    return erreurs;
  }

  private allerAuPremierChampEnFaute(): void {
    for (const etape of ETAPES) {
      if (etape === 2 ? this.photos.elements().length === 0 : champsVisibles(this.f, etape).some((c) => c().invalid())) {
        if (etape === 2) {
          this.erreurPhotos.set(auMoinsUnePhoto());
        }
        this.aller(etape, true);
        return;
      }
    }
  }

  /** Ouvre un onglet après un refus ; le focus va au premier champ en faute, ou au titre de l'étape. */
  private aller(etape: Etape, versLaFaute = false): void {
    this.choisir(etape);
    afterNextRender(
      () => {
        const enFaute = versLaFaute ? champsVisibles(this.f, etape).find((c) => c().invalid()) : undefined;
        if (enFaute) {
          enFaute().focusBoundControl();
        } else {
          this.hote.nativeElement.querySelector<HTMLElement>('.ph2')?.focus();
        }
      },
      { injector: this.injector },
    );
  }
}
