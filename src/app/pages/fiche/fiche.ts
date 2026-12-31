import { DOCUMENT, isPlatformBrowser, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  LOCALE_ID,
  PLATFORM_ID,
  RESPONSE_INIT,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { tap } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { erreurDepuis, estIndisponible, estIntrouvable } from '../../api/erreurs';
import { signalerPanne } from '../../commun/panne-serveur';
import { Fiche as DonneesFiche, Periode } from '../../api/modeles';
import { Stockage } from '../../api/stockage';
import { FavorisService } from '../../commun/favoris.service';
import { HorsLigneService } from '../../commun/hors-ligne.service';
import { quandLibre } from '../../commun/quand-libre';
import { MessagesService } from '../../commun/messages.service';
import { Seo } from '../../commun/seo.service';
import { SITE_URL } from '../../config';
import { NUITS_MAX } from '../../regles/calcul';
import { joursEntre } from '../../regles/dates';
import { nomType } from '../../regles/etiquettes';
import { paramsVille } from '../../regles/filtres-url';
import { plusGrande } from '../../regles/images';
import { prix } from '../../regles/prix';
import { Feuille } from '../../ui/feuille/feuille';
import { Icone } from '../../ui/icone/icone';
import { PrixPipe } from '../../ui/prix.pipe';
import { Rangee } from '../../ui/rangee/rangee';
import { Contact, titreContact } from '../contact/contact';
import { Introuvable } from '../introuvable/introuvable';
import { Signalement } from '../signalement/signalement';
import { FicheCorps, photosDeLaFiche } from './fiche-corps';
import { DatesSejour } from './vrai-prix';

/** Les références déjà vues pendant la session : une vue n'est comptée qu'une fois. */
const CLE_VUES = 'bn.vues';
/** Les paramètres de l'adresse que la fiche gère elle-même ; les autres (utm_source…) restent tels quels. */
const PARAMETRES_FICHE = ['periode', 'arrivee', 'depart'];
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Des dates d'adresse utilisables, comme dans la recherche : deux vrais jours, de 1 à 90 nuits ; sinon ignorées. */
function datesValides(arrivee: string | undefined, depart: string | undefined): DatesSejour | null {
  if (!arrivee || !depart || !JOUR.test(arrivee) || !JOUR.test(depart)) {
    return null;
  }
  // joursEntre est NaN pour un jour qui n'existe pas (30 février) : la comparaison est alors fausse.
  const nuits = joursEntre(arrivee, depart);
  return nuits >= 1 && nuits <= NUITS_MAX ? { arrivee, depart } : null;
}

/**
 * La fiche d'une annonce : les photos, qui publie, le vrai prix, ce qu'il y a, la description, le quartier sur la carte,
 * le rappel de la visite gratuite et les annonces similaires. Une référence en minuscules ou un slug ancien affichent la
 * fiche quand même, et l'adresse est remise au propre dans le navigateur.
 */
@Component({
  selector: 'bn-fiche',
  imports: [FicheCorps, Rangee, Introuvable, Icone, PrixPipe, Feuille, Contact, Signalement],
  templateUrl: './fiche.html',
  styleUrl: './fiche.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fiche {
  // Le chemin (/annonce/:ref/:slug), puis les paramètres de l'adresse, par les entrées de route.
  readonly ref = input.required<string>();
  readonly slug = input<string>();
  readonly periode = input<string>();
  readonly arrivee = input<string>();
  readonly depart = input<string>();

  private readonly api = inject(AnnoncesApi);
  private readonly stockage = inject(Stockage);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly messages = inject(MessagesService);
  private readonly seo = inject(Seo);
  private readonly locale = inject(LOCALE_ID);
  private readonly site = inject(SITE_URL).replace(/\/+$/, '');
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  /** Fourni seulement par le serveur de rendu. */
  private readonly reponse = inject(RESPONSE_INIT, { optional: true });
  protected readonly favoris = inject(FavorisService);
  private readonly horsLigne = inject(HorsLigneService);

  /** Chargée une fois par référence : changer de dates ou de période ne la recharge pas. */
  protected readonly annonce = rxResource({
    params: () => this.ref().toUpperCase(),
    stream: ({ params }) => this.api.fiche(params).pipe(tap({ error: (e: unknown) => signalerPanne(this.reponse, e) })),
  });

  /** L'annonce chargée ; sans connexion, la copie gardée lors d'une visite précédente. */
  protected readonly fiche = computed(() => (this.annonce.hasValue() ? this.annonce.value() : this.copie()));
  protected readonly erreur = computed(() => (this.annonce.status() === 'error' ? erreurDepuis(this.annonce.error()) : null));
  protected readonly introuvable = computed(() => {
    const e = this.erreur();
    return e !== null && estIntrouvable(e);
  });
  /** Pour une API injoignable seulement : une annonce retirée (404) ne revient pas par sa copie. Sur le serveur, rien n'est gardé. */
  protected readonly copie = computed(() => {
    const e = this.erreur();
    return e !== null && estIndisponible(e) ? this.horsLigne.lire(this.ref()) : null;
  });
  protected readonly enCopie = computed(() => !this.annonce.hasValue() && this.copie() !== null);

  private readonly periodeChoisie = linkedSignal<Periode | null>(() => {
    const p = this.periode();
    return p === 'mois' || p === 'nuit' ? p : null;
  });
  protected readonly deuxPrix = computed(() => {
    const f = this.fiche();
    return f !== null && f.price_month !== null && f.price_night !== null;
  });
  /** La période de l'annonce si elle n'a qu'un prix ; sinon celle choisie, au mois par défaut. */
  protected readonly periodeAffichee = computed<Periode>(() => {
    const f = this.fiche();
    if (f !== null && !this.deuxPrix()) {
      return f.price_month !== null ? 'mois' : 'nuit';
    }
    return this.periodeChoisie() ?? 'mois';
  });
  protected readonly dates = linkedSignal<DatesSejour | null>(() => datesValides(this.arrivee(), this.depart()));

  protected readonly similaires = rxResource({
    params: () => {
      const f = this.fiche();
      return f ? { ref: f.reference, periode: this.periodeAffichee() } : undefined;
    },
    stream: ({ params }) => this.api.similaires(params.ref, params.periode),
  });
  protected readonly cartesSimilaires = computed(() => (this.similaires.hasValue() ? this.similaires.value() : []));

  /** Pour l'image de partage : la première photo, ou la couverture. */
  private readonly photos = computed(() => {
    const f = this.fiche();
    return f ? photosDeLaFiche(f) : [];
  });
  protected readonly favori = computed(() => {
    const f = this.fiche();
    return f !== null && this.favoris.estFavori(f.reference);
  });

  /** Le contenu des feuilles n'existe que pendant qu'elles sont ouvertes : il repart de zéro à chaque ouverture. */
  protected readonly contactOuvert = signal(false);
  protected readonly signalementOuvert = signal(false);
  protected readonly titreDuContact = computed(() => {
    const f = this.fiche();
    return f ? titreContact(f) : '';
  });

  /** « Retour » sans page précédente dans le site : les résultats du quartier et de la période. */
  private readonly arbreRetour = computed(() => {
    const f = this.fiche();
    return this.router.createUrlTree(['/recherche'], { queryParams: f ? this.parametresRecherche(f) : {} });
  });
  /** Les résultats proches de cette annonce : sa ville, sa période et, s'il est de la liste, son quartier. */
  protected readonly lienSimilaires = computed(() => {
    const f = this.fiche();
    return f ? this.parametresRecherche(f) : {};
  });
  protected readonly lienRetour = computed(() => this.location.prepareExternalUrl(this.router.serializeUrl(this.arbreRetour())));

  constructor() {
    effect(() => {
      const f = this.fiche();
      if (!f) {
        return;
      }
      const periode = this.periodeAffichee();
      untracked(() =>
        this.seo.definir({
          titre: f.title,
          description: this.descriptionSeo(f, periode),
          chemin: `/annonce/${f.reference}/${f.slug}`,
          image: plusGrande(this.photos()[0]?.sizes ?? []),
          type: 'article',
        }),
      );
    });

    // Dans le navigateur : l'adresse canonique, avec la période et les dates choisies sur la page.
    effect(() => {
      const f = this.fiche();
      if (!f || !this.navigateur) {
        return;
      }
      const chemin = `/annonce/${f.reference}/${f.slug}`;
      const requete = this.requete(this.deuxPrix() && this.periodeAffichee() === 'nuit', this.dates());
      untracked(() => {
        if (this.location.path() !== (requete ? `${chemin}?${requete}` : chemin)) {
          this.location.replaceState(chemin, requete);
        }
      });
    });

    // Dans le navigateur : chaque fiche chargée est gardée, pour être relue sans connexion. Rien ne presse : quand le
    // navigateur est libre, hors de l'hydratation de la fiche.
    effect(() => {
      if (this.navigateur && this.annonce.hasValue()) {
        const f = this.annonce.value();
        untracked(() => quandLibre(() => this.horsLigne.garder(f)));
      }
    });

    // Une vue par session, comptée dans le navigateur seulement, jamais pour une copie, et quand le navigateur est libre.
    effect(() => {
      const ref = this.annonce.hasValue() ? this.annonce.value().reference : undefined;
      if (ref && this.navigateur) {
        untracked(() => quandLibre(() => this.compterVue(ref)));
      }
    });
  }

  protected ouvrirContact(feuille: Feuille): void {
    this.contactOuvert.set(true);
    feuille.ouvrir();
  }

  protected ouvrirSignalement(feuille: Feuille): void {
    this.signalementOuvert.set(true);
    feuille.ouvrir();
  }

  protected choisirPeriode(p: Periode): void {
    this.periodeChoisie.set(p);
  }

  /** La page précédente du site si elle existe (ses filtres et son défilement reviennent), sinon les résultats. */
  protected retour(e: MouseEvent): void {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      void this.router.navigateByUrl(this.arbreRetour());
    }
  }

  /** Le partage du téléphone s'il existe, sinon le lien copié. */
  protected async partager(): Promise<void> {
    const f = this.fiche();
    const nav = this.document.defaultView?.navigator;
    if (!f || !nav) {
      return;
    }
    const url = this.site + this.location.prepareExternalUrl(this.location.path());
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: f.title, url });
      } catch {
        // Partage annulé.
      }
      return;
    }
    try {
      await nav.clipboard.writeText(url);
      this.messages.afficher($localize`:@@fiche.lienCopie:Lien copié`);
    } catch {
      this.messages.afficher($localize`:@@fiche.lienNonCopie:Le lien n'a pas pu être copié.`, 'erreur');
    }
  }

  /** ?ville= (hors Yaoundé), la période, et le quartier seulement s'il est de la liste : la recherche refuse les autres. */
  private parametresRecherche(f: DonneesFiche): Params {
    const quartier = f.quartier.status === 'valide' ? { quartier: f.quartier.slug } : {};
    return { ...paramsVille(f.ville.slug), periode: this.periodeAffichee(), ...quartier };
  }

  private descriptionSeo(f: DonneesFiche, periode: Periode): string {
    const fin =
      f.publisher === 'agent'
        ? $localize`:@@fiche.seo.agent:Publié par l'agent sur BailleurNet.`
        : $localize`:@@fiche.seo.proprietaire:Publié par le propriétaire sur BailleurNet.`;
    const valeur = periode === 'mois' ? f.price_month : f.price_night;
    if (valeur === null) {
      return fin;
    }
    const type = nomType(f.type);
    const quartier = f.quartier.name;
    const montant = prix(valeur, this.locale);
    const debut =
      periode === 'mois'
        ? $localize`:@@fiche.seo.mois:${type}:type: à ${quartier}:quartier:, ${montant}:prix: par mois.`
        : $localize`:@@fiche.seo.nuit:${type}:type: à ${quartier}:quartier:, ${montant}:prix: par nuit.`;
    return `${debut} ${fin}`;
  }

  /** Les paramètres de l'adresse : ceux d'ailleurs (utm_source…), puis la période (à la nuit seulement) et les dates. */
  private requete(nuit: boolean, dates: DatesSejour | null): string {
    const parametres = new URLSearchParams();
    const actuels = this.route.snapshot.queryParamMap;
    for (const cle of actuels.keys.filter((c) => !PARAMETRES_FICHE.includes(c))) {
      actuels.getAll(cle).forEach((v) => parametres.append(cle, v));
    }
    if (nuit) {
      parametres.set('periode', 'nuit');
    }
    if (dates) {
      parametres.set('arrivee', dates.arrivee);
      parametres.set('depart', dates.depart);
    }
    return parametres.toString();
  }

  private compterVue(ref: string): void {
    const brut = this.stockage.lireSession<unknown>(CLE_VUES, []);
    const vues = Array.isArray(brut) ? brut.filter((r): r is string => typeof r === 'string') : [];
    if (vues.includes(ref)) {
      return;
    }
    this.api.vue(ref).subscribe({ error: () => undefined });
    this.stockage.ecrireSession(CLE_VUES, [...vues, ref]);
  }
}
