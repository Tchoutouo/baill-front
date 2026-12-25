import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { ConfirmationApi } from '../../api/confirmation.api';
import { ErreurApi, erreurDepuis } from '../../api/erreurs';
import { LienConfirmation } from '../../api/modeles';
import { Stockage } from '../../api/stockage';
import { Seo } from '../../commun/seo.service';
import { Icone } from '../../ui/icone/icone';

/** Les jetons déjà confirmés dans cet onglet : recharger la page relit l'annonce sans la confirmer une seconde fois. */
const CLE = 'bn.confirme';
const GARDES_MAX = 20;

type Refus = 'masquee_par_equipe' | 'action_impossible' | 'lien_inconnu' | 'lien_expire' | 'reseau';
type Vue = { quoi: 'chargement' } | { quoi: 'lien'; lien: LienConfirmation } | { quoi: 'refus'; refus: Refus };

function refusDe(e: ErreurApi): Refus {
  if (e.statut === 409) {
    return e.code === 'masquee_par_equipe' ? 'masquee_par_equipe' : 'action_impossible';
  }
  if (e.statut === 410) {
    return 'lien_expire';
  }
  return e.statut === 404 ? 'lien_inconnu' : 'reseau';
}

/**
 * Le lien du SMS « Votre annonce est-elle toujours libre ? » : l'ouvrir confirme, une seule fois par onglet ; ensuite,
 * « C'est loué » ou « Elle est de nouveau libre ». Sans compte : le jeton suffit.
 */
@Component({
  selector: 'bn-confirmation',
  imports: [RouterLink, Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = vue();
    <section class="okwrap">
      @if (v.quoi === 'lien') {
        @let l = v.lien;
        @switch (etatDe(l)) {
          @case ('en_ligne') {
            <div class="okc" aria-hidden="true"><bn-icone nom="i-check" /></div>
            <h1 i18n="@@confirmation.merci">Merci&nbsp;! Votre annonce «&nbsp;{{ l.title }}&nbsp;» à {{ l.quartier.name }} reste en ligne.</h1>
            <p class="q" i18n="@@confirmation.plusLibre">Elle n'est plus libre&nbsp;?</p>
            <button type="button" class="btn-full o" [attr.aria-disabled]="enCours() ? 'true' : null" (click)="repondre('louee')" i18n="@@mesAnnonces.cestLoue">C'est loué</button>
          }
          @case ('louee') {
            <div class="okc" aria-hidden="true"><bn-icone nom="i-check" /></div>
            <h1 i18n="@@confirmation.louee">C'est noté&nbsp;: l'annonce «&nbsp;{{ l.title }}&nbsp;» est marquée louée. Elle ne s'affiche plus.</h1>
            <button type="button" class="btn-full o" [attr.aria-disabled]="enCours() ? 'true' : null" (click)="repondre('libre')" i18n="@@confirmation.deNouveauLibre">Elle est de nouveau libre</button>
          }
          @case ('masquee') {
            <h1 i18n="@@mesAnnonces.masqueeDisponibilite">Masquée&nbsp;: confirmez qu'elle est toujours libre pour la remettre en ligne.</h1>
            <button type="button" class="btn-full g" [attr.aria-disabled]="enCours() ? 'true' : null" (click)="repondre('libre')" i18n="@@mesAnnonces.toujoursLibre">Toujours libre</button>
          }
          @case ('equipe') {
            <h1 i18n="@@confirmation.masqueeEquipe">Cette annonce a été masquée par notre équipe. Vous ne pouvez pas la remettre en ligne vous-même.</h1>
          }
          @default {
            <h1 i18n="@@confirmation.impossible">Cette annonce ne peut plus être confirmée par ce lien.</h1>
          }
        }
      } @else if (v.quoi === 'refus') {
        @switch (v.refus) {
          @case ('masquee_par_equipe') {
            <h1 i18n="@@confirmation.masqueeEquipe">Cette annonce a été masquée par notre équipe. Vous ne pouvez pas la remettre en ligne vous-même.</h1>
          }
          @case ('action_impossible') {
            <h1 i18n="@@confirmation.impossible">Cette annonce ne peut plus être confirmée par ce lien.</h1>
          }
          @case ('lien_inconnu') {
            <h1 i18n="@@confirmation.inconnu">Ce lien n'est pas valable.</h1>
          }
          @case ('lien_expire') {
            <h1 i18n="@@confirmation.expire">Ce lien a expiré. Connectez-vous pour gérer vos annonces.</h1>
          }
          @default {
            <h1 i18n="@@confirmation.reseau">La réponse n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.</h1>
            <button type="button" class="btn-full g" [attr.aria-disabled]="enCours() ? 'true' : null" (click)="reessayer()" i18n="@@recherche.reessayer">Réessayer</button>
          }
        }
      } @else {
        <p class="attente" aria-busy="true" i18n="@@confirmation.chargement">Un instant…</p>
      }
      <a class="lnk" routerLink="/compte/annonces" i18n="@@compte.annonces">Mes annonces</a>
    </section>
  `,
  styles: `
    :host {
      display: block;
      padding: 32px 18px 48px;
    }
    .okwrap {
      max-width: 420px;
      margin: 0 auto;
      text-align: center;
    }
    .okc {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      margin: 0 auto 14px;
      border-radius: 50%;
      background: var(--green-soft);
      color: var(--green);
    }
    .okc bn-icone {
      width: 32px;
      height: 32px;
    }
    h1 {
      margin: 0 0 8px;
      font-family: var(--f-display);
      font-size: 22px;
      font-weight: 800;
      line-height: 1.25;
      text-wrap: balance;
    }
    .q {
      margin: 20px 0 8px;
      color: var(--slate);
      font-size: 14px;
    }
    .attente {
      color: var(--slate);
      font-size: 15px;
    }
    .btn-full {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 48px;
      margin-top: 12px;
      padding: 12px;
      border-radius: 14px;
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-full.o {
      border: 1.5px solid var(--ink);
      background: #fff;
      color: var(--ink);
    }
    .btn-full.g {
      border: 0;
      background: var(--green);
      color: #fff;
    }
    .btn-full[aria-disabled='true'] {
      cursor: progress;
      opacity: 0.7;
    }
    .lnk {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      margin-top: 16px;
      color: var(--green-deep);
      font-size: 14.5px;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
})
export class Confirmation {
  readonly token = input.required<string>();

  private readonly api = inject(ConfirmationApi);
  private readonly stockage = inject(Stockage);
  private readonly seo = inject(Seo);
  protected readonly vue = signal<Vue>({ quoi: 'chargement' });
  protected readonly enCours = signal(false);
  /** La dernière demande, que « Réessayer » rejoue. */
  private derniere: (() => Promise<void>) | null = null;

  constructor() {
    effect(() => {
      const token = this.token();
      untracked(() => {
        this.seo.definir({ titre: $localize`:@@confirmation.titre:Votre annonce`, chemin: `/c/${token}`, indexer: false });
        // Déjà confirmé dans cet onglet (page rechargée) : on relit seulement.
        if (this.confirmes().includes(token)) {
          void this.demander(() => this.api.lire(token), null);
        } else {
          void this.demander(() => this.api.repondre(token, 'libre'), token);
        }
      });
    });
  }

  protected etatDe(l: LienConfirmation): 'en_ligne' | 'louee' | 'masquee' | 'equipe' | 'autre' {
    if (l.status === 'en_ligne' || l.status === 'louee') {
      return l.status;
    }
    if (l.status === 'masquee') {
      return l.hidden_reason === 'equipe' ? 'equipe' : 'masquee';
    }
    return 'autre';
  }

  protected repondre(reponse: 'libre' | 'louee'): void {
    if (this.enCours()) {
      return;
    }
    const token = this.token();
    void this.demander(() => this.api.repondre(token, reponse), token);
  }

  protected reessayer(): void {
    if (!this.enCours()) {
      void this.derniere?.();
    }
  }

  /** `garder` : le jeton à retenir une fois la réponse acceptée, pour ne pas confirmer deux fois. */
  private async demander(appel: () => Observable<LienConfirmation>, garder: string | null): Promise<void> {
    this.derniere = () => this.demander(appel, garder);
    this.enCours.set(true);
    try {
      const lien = await firstValueFrom(appel());
      if (garder !== null) {
        this.garder(garder);
      }
      this.vue.set({ quoi: 'lien', lien });
    } catch (e) {
      this.vue.set({ quoi: 'refus', refus: refusDe(erreurDepuis(e)) });
    } finally {
      this.enCours.set(false);
    }
  }

  private confirmes(): string[] {
    const liste = this.stockage.lireSession<unknown>(CLE, []);
    return Array.isArray(liste) ? liste.filter((t): t is string => typeof t === 'string') : [];
  }

  private garder(token: string): void {
    const liste = this.confirmes();
    if (!liste.includes(token)) {
      this.stockage.ecrireSession(CLE, [...liste, token].slice(-GARDES_MAX));
    }
  }
}
