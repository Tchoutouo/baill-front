import { ChangeDetectionStrategy, Component, computed, effect, inject, input, LOCALE_ID, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { DecisionEquipe, EquipeApi } from '../../api/equipe.api';
import { ErreurApi, erreurDepuis, estIndisponible, estIntrouvable } from '../../api/erreurs';
import { AnnonceEquipe, Decision, MotifRefus, Periode, TypeLogement } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SessionService } from '../../commun/session.service';
import { ficheApercu } from '../../regles/annonce-form';
import { dateLongue } from '../../regles/dates';
import { nomType } from '../../regles/etiquettes';
import { estAnglais } from '../../regles/langue';
import { prix } from '../../regles/prix';
import { telephoneLisible } from '../../regles/telephone';
import { Feuille } from '../../ui/feuille/feuille';
import { FicheCorps } from '../fiche/fiche-corps';
import { DatesSejour } from '../fiche/vrai-prix';
import { Introuvable } from '../introuvable/introuvable';
import { contactLisible, MESSAGES_EQUIPE, nomComplet, nomEtat, NoteEquipe, sessionPerdue, teinteEtat } from './commun';

/**
 * Les décisions possibles, selon l'état : en attente ou avec des modifications proposées, « Accepter » et « Refuser » ;
 * en ligne, « Masquer » et « Retirer » ; masquée par l'équipe, « Remettre en ligne » et « Retirer » ; une annonce
 * retirée, rien ; tout autre état, « Retirer ». Des modifications sur une annonce en ligne gardent « Masquer » et « Retirer ».
 */
export function actionsEquipe(a: AnnonceEquipe): DecisionEquipe[] {
  const relire: DecisionEquipe[] = a.status === 'en_attente' || a.pending !== null ? ['accepter', 'refuser'] : [];
  switch (a.status) {
    case 'en_attente':
    case 'retiree':
      return relire;
    case 'en_ligne':
      return [...relire, 'masquer', 'retirer'];
    case 'masquee':
      return a.hidden_reason === 'equipe' ? [...relire, 'remettre', 'retirer'] : [...relire, 'retirer'];
    default:
      return [...relire, 'retirer'];
  }
}

type ActionNote = 'masquer' | 'retirer' | 'remettre';

/** Les champs que le bailleur peut modifier, dans l'ordre du formulaire de publication. */
const CHAMPS = [
  'title',
  'description',
  'price_month',
  'advance_months',
  'deposit_months',
  'agent_commission',
  'price_night',
  'price_week',
  'stay_deposit',
  'equipments',
  'photos',
  'landmark',
  'whatsapp_phone',
  'call_phone',
  'type',
  'quartier',
  'furnished',
  'publisher',
] as const;

function libelleChamp(champ: string): string {
  switch (champ) {
    case 'title':
      return $localize`:@@equipe.champ.titre:Titre`;
    case 'description':
      return $localize`:@@equipe.champ.description:Description`;
    case 'price_month':
      return $localize`:@@equipe.champ.loyer:Loyer par mois`;
    case 'advance_months':
      return $localize`:@@equipe.champ.avance:Avance`;
    case 'deposit_months':
      return $localize`:@@equipe.champ.caution:Caution`;
    case 'agent_commission':
      return $localize`:@@equipe.champ.commission:Commission de l'agent`;
    case 'price_night':
      return $localize`:@@equipe.champ.nuit:Prix par nuit`;
    case 'price_week':
      return $localize`:@@equipe.champ.semaine:Prix à la semaine`;
    case 'stay_deposit':
      return $localize`:@@equipe.champ.cautionSejour:Caution du séjour`;
    case 'equipments':
      return $localize`:@@equipe.champ.equipements:Équipements`;
    case 'photos':
      return $localize`:@@equipe.champ.photos:Photos`;
    case 'landmark':
      return $localize`:@@equipe.champ.repere:Repère`;
    case 'whatsapp_phone':
      return $localize`:@@equipe.champ.whatsapp:Numéro WhatsApp`;
    case 'call_phone':
      return $localize`:@@equipe.champ.appels:Numéro pour les appels`;
    case 'type':
      return $localize`:@@equipe.champ.type:Type`;
    case 'quartier':
      return $localize`:@@equipe.champ.quartier:Quartier`;
    case 'furnished':
      return $localize`:@@equipe.champ.meuble:Meublé`;
    case 'publisher':
      return $localize`:@@equipe.champ.publieur:Qui publie`;
    default:
      return champ;
  }
}

function nomDecision(d: Decision): string {
  switch (d) {
    case 'accepte':
      return $localize`:@@equipe.decision.accepte:Acceptée`;
    case 'refuse':
      return $localize`:@@equipe.decision.refuse:Refusée`;
    case 'modifications_acceptees':
      return $localize`:@@equipe.decision.modificationsAcceptees:Modifications acceptées`;
    case 'modifications_refusees':
      return $localize`:@@equipe.decision.modificationsRefusees:Modifications refusées`;
    case 'masque':
      return $localize`:@@equipe.decision.masque:Masquée`;
    case 'retire':
      return $localize`:@@equipe.decision.retire:Retirée`;
    case 'remis':
      return $localize`:@@equipe.decision.remis:Remise en ligne`;
    case 'signalements_classes':
      return $localize`:@@equipe.decision.signalementsClasses:Signalements classés`;
  }
}

const VIDE = '—';

/** La page d'une annonce pour l'équipe : son bailleur, les modifications proposées, la fiche telle qu'elle apparaîtra, l'historique et les décisions. */
@Component({
  selector: 'bn-annonce-equipe',
  imports: [RouterLink, FicheCorps, Feuille, NoteEquipe, Introuvable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './annonce-equipe.html',
  styleUrls: ['./equipe.css', './annonce-equipe.css'],
})
export class PageAnnonceEquipe {
  readonly ref = input.required<string>();

  private readonly api = inject(EquipeApi);
  private readonly referentiel = inject(ReferentielService);
  private readonly messages = inject(MessagesService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly feuille = viewChild.required<Feuille>('feuille');

  protected readonly annonce = rxResource({ params: () => this.ref(), stream: ({ params }) => this.api.annonce(params) });
  private readonly listeMotifs = rxResource({ stream: () => this.api.motifs() });
  protected readonly motifs = computed<MotifRefus[]>(() => (this.listeMotifs.hasValue() ? this.listeMotifs.value() : []));

  protected readonly erreur = computed<ErreurApi | null>(() => (this.annonce.status() === 'error' ? erreurDepuis(this.annonce.error()) : null));
  protected readonly introuvable = computed(() => {
    const e = this.erreur();
    return e !== null && estIntrouvable(e);
  });

  protected readonly actions = computed(() => (this.annonce.hasValue() ? actionsEquipe(this.annonce.value()) : []));

  /** La période montrée dans l'aperçu : le mois s'il y a un loyer, sinon la nuit ; la bascule de l'aperçu la change. */
  private readonly periodeChoisie = signal<Periode | null>(null);
  protected readonly periode = computed<Periode>(() => {
    const choisie = this.periodeChoisie();
    if (choisie) {
      return choisie;
    }
    return this.annonce.hasValue() && this.annonce.value().price_month === null ? 'nuit' : 'mois';
  });
  protected readonly dates = signal<DatesSejour | null>(null);

  protected readonly apercu = computed(() => {
    if (!this.annonce.hasValue()) {
      return null;
    }
    const a = this.annonce.value();
    const quartier = a.quartier === null ? undefined : this.referentiel.quartier(a.ville, a.quartier);
    return ficheApercu(a, quartier, this.referentiel.equipements(), this.referentiel.ville(a.ville));
  });

  protected readonly bailleur = computed(() => {
    if (!this.annonce.hasValue()) {
      return null;
    }
    const o = this.annonce.value().owner;
    return {
      nom: nomComplet(o),
      contact: contactLisible(o),
      inscrit: o.created_at ? dateLongue(o.created_at, this.locale) : null,
      bloque: o.status === 'bloque',
    };
  });

  protected readonly modifications = computed(() => {
    if (!this.annonce.hasValue() || this.annonce.value().pending === null) {
      return [];
    }
    const a = this.annonce.value();
    const champs = a.pending?.fields ?? [];
    const ordonnes = [...CHAMPS.filter((c) => champs.includes(c)), ...champs.filter((c) => !(CHAMPS as readonly string[]).includes(c))];
    const live = (a.live ?? {}) as Record<string, unknown>;
    const propose = a as unknown as Record<string, unknown>;
    return ordonnes.map((c) => ({ champ: c, libelle: libelleChamp(c), enLigne: this.valeur(c, live[c]), propose: this.valeur(c, propose[c]) }));
  });

  protected readonly historique = computed(() => {
    if (!this.annonce.hasValue()) {
      return [];
    }
    return this.annonce.value().history.map((h) => ({
      decision: nomDecision(h.decision),
      qui: h.by ? [h.by.first_name, h.by.last_name].filter((n) => n && n.trim() !== '').join(' ') : null,
      date: h.at ? dateLongue(h.at, this.locale) : VIDE,
      motif: h.reason_code ? this.libelleCode(h.reason_code) : null,
      texte: h.reason_text,
    }));
  });

  protected readonly titrePage = computed(() => $localize`:@@equipe.annonce.titre:Annonce ${this.ref()}:ref:`);

  protected readonly etat = computed(() => {
    if (!this.annonce.hasValue()) {
      return null;
    }
    const a = this.annonce.value();
    return { nom: nomEtat(a.status, a.hidden_reason), teinte: teinteEtat(a.status) };
  });

  // La feuille : refuser avec un motif, ou masquer / retirer / remettre avec une note interne.
  protected readonly action = signal<'refuser' | ActionNote | null>(null);
  protected readonly enCours = signal(false);
  protected readonly motif = signal('');
  protected readonly message = signal('');
  protected readonly erreurMotif = signal<string | null>(null);
  protected readonly erreurMessage = signal<string | null>(null);

  protected readonly titreFeuille = computed(() => {
    switch (this.action()) {
      case 'refuser':
        return $localize`:@@equipe.refuserAnnonce:Refuser l'annonce`;
      case 'masquer':
        return $localize`:@@equipe.masquerAnnonce:Masquer l'annonce`;
      case 'retirer':
        return $localize`:@@equipe.retirerAnnonce:Retirer l'annonce`;
      case 'remettre':
        return $localize`:@@equipe.remettreAnnonce:Remettre l'annonce en ligne`;
      default:
        return '';
    }
  });

  protected readonly boutonNote = computed(() => {
    switch (this.action()) {
      case 'masquer':
        return $localize`:@@equipe.masquerAnnonce:Masquer l'annonce`;
      case 'retirer':
        return $localize`:@@equipe.retirerAnnonce:Retirer l'annonce`;
      default:
        return $localize`:@@equipe.remettre:Remettre en ligne`;
    }
  });

  constructor() {
    this.referentiel.chargerEquipements();
    const seo = inject(Seo);
    effect(() => seo.definir({ titre: this.titrePage(), chemin: `/equipe/annonces/${this.ref()}`, indexer: false }));
  }

  protected choisirPeriode(p: Periode): void {
    this.periodeChoisie.set(p);
  }

  protected accepter(): void {
    this.lancer('accepter', this.api.decider(this.ref(), 'accepter'));
  }

  protected ouvrirRefus(): void {
    this.action.set('refuser');
    this.feuille().ouvrir();
  }

  protected ouvrirNote(action: ActionNote): void {
    this.action.set(action);
    this.feuille().ouvrir();
  }

  /** Après toute fermeture de la feuille : elle repart vide. */
  protected feuilleFermee(): void {
    this.action.set(null);
    this.motif.set('');
    this.message.set('');
    this.erreurMotif.set(null);
    this.erreurMessage.set(null);
  }

  protected choisirMotif(e: Event): void {
    this.motif.set((e.target as HTMLSelectElement).value);
    this.erreurMotif.set(null);
    this.erreurMessage.set(null);
  }

  protected saisirMessage(e: Event): void {
    this.message.set((e.target as HTMLTextAreaElement).value);
    this.erreurMessage.set(null);
  }

  protected refuser(e: Event): void {
    e.preventDefault();
    const reason = this.motif();
    const texte = this.message().trim();
    this.erreurMotif.set(reason === '' ? $localize`:@@equipe.choisissezMotif:Choisissez un motif.` : null);
    this.erreurMessage.set(reason === 'autre' && texte === '' ? $localize`:@@equipe.precisezMotif:Précisez le motif.` : null);
    if (this.erreurMotif() || this.erreurMessage()) {
      return;
    }
    this.lancer('refuser', this.api.decider(this.ref(), 'refuser', texte === '' ? { reason } : { reason, text: texte }));
  }

  protected noter(note: string | undefined): void {
    const action = this.action();
    if (action === null || action === 'refuser') {
      return;
    }
    this.lancer(action, this.api.decider(this.ref(), action, note === undefined ? undefined : { text: note }));
  }

  protected fermerFeuille(): void {
    this.feuille().fermer();
  }

  protected libelleMotif(m: MotifRefus): string {
    return estAnglais(this.locale) ? m.label_en : m.label_fr;
  }

  private libelleCode(code: string): string {
    const m = this.motifs().find((x) => x.code === code);
    return m ? this.libelleMotif(m) : code;
  }

  /** Accepter ou refuser ramène à la relecture ; les autres décisions restent sur la page, mise à jour. */
  private lancer(action: DecisionEquipe, appel: Observable<AnnonceEquipe>): void {
    if (this.enCours()) {
      return;
    }
    this.enCours.set(true);
    appel.subscribe({
      next: (a) => {
        this.enCours.set(false);
        this.feuille().fermer();
        switch (action) {
          case 'accepter':
            this.messages.afficher($localize`:@@equipe.accepteeFait:Annonce acceptée.`);
            void this.router.navigate(['/equipe/relecture']);
            return;
          case 'refuser':
            this.messages.afficher($localize`:@@equipe.refuseeFait:Annonce refusée.`);
            void this.router.navigate(['/equipe/relecture']);
            return;
          case 'masquer':
            this.messages.afficher(MESSAGES_EQUIPE.masquee());
            break;
          case 'retirer':
            this.messages.afficher(MESSAGES_EQUIPE.retiree());
            break;
          case 'remettre':
            this.messages.afficher(MESSAGES_EQUIPE.remise());
            break;
        }
        this.annonce.set(a);
      },
      error: (e: unknown) => {
        this.enCours.set(false);
        this.feuille().fermer();
        const erreur = erreurDepuis(e);
        if (sessionPerdue(erreur, this.session, this.router)) {
          return;
        }
        this.messages.afficher(this.messageErreur(erreur), 'erreur');
      },
    });
  }

  private messageErreur(e: ErreurApi): string {
    switch (e.code) {
      case 'photos_en_traitement':
        return $localize`:@@equipe.erreur.photosEnTraitement:Des photos sont encore en traitement. Réessayez dans une minute.`;
      case 'photo_en_echec':
        return $localize`:@@equipe.erreur.photoEnEchec:Une photo n'a pas pu être traitée\u00a0: refusez l'annonce ou attendez que le bailleur la remplace.`;
      case 'compte_bloque':
        return $localize`:@@equipe.erreur.compteBloque:Le compte du bailleur est bloqué.`;
      default:
        return estIndisponible(e) ? MESSAGES_EQUIPE.coupure() : MESSAGES_EQUIPE.actionImpossible();
    }
  }

  /** Une valeur du tableau des modifications, lisible ; « — » si elle est vide. */
  private valeur(champ: string, v: unknown): string {
    if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) {
      return VIDE;
    }
    switch (champ) {
      case 'price_month':
      case 'agent_commission':
      case 'price_night':
      case 'price_week':
      case 'stay_deposit':
        return typeof v === 'number' ? prix(v, this.locale) : VIDE;
      case 'advance_months':
      case 'deposit_months':
        return typeof v === 'number' ? (v === 1 ? $localize`:@@equipe.unMois:1 mois` : $localize`:@@equipe.nMois:${v}:n: mois`) : VIDE;
      case 'equipments':
        return Array.isArray(v) && v.length > 0 ? v.map((code: string) => this.referentiel.libelleEquipement(code) ?? code).join(', ') : VIDE;
      case 'photos':
        if (!Array.isArray(v)) {
          return VIDE;
        }
        return v.length === 1 ? $localize`:@@equipe.unePhoto:1 photo` : $localize`:@@equipe.nPhotos:${v.length}:n: photos`;
      case 'whatsapp_phone':
      case 'call_phone':
        return telephoneLisible(String(v));
      case 'type':
        return nomType(v as TypeLogement);
      case 'quartier':
        return this.annonce.hasValue() ? (this.referentiel.nomQuartier(this.annonce.value().ville, String(v)) ?? String(v)) : String(v);
      case 'furnished':
        return v ? $localize`:@@equipe.oui:Oui` : $localize`:@@equipe.non:Non`;
      case 'publisher':
        return v === 'agent' ? $localize`:@@carte.agent:Agent` : $localize`:@@carte.proprietaire:Propriétaire`;
      default:
        return String(v);
    }
  }
}
