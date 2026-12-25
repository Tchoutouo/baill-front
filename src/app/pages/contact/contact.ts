import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID, signal } from '@angular/core';
import { AnnoncesApi } from '../../api/annonces.api';
import { erreurDepuis } from '../../api/erreurs';
import { Fiche, Periode } from '../../api/modeles';
import { Liens } from '../../commun/liens';
import { telephoneLisible } from '../../regles/telephone';
import { lienWhatsapp, messageWhatsapp, questionsContact } from '../../regles/whatsapp';
import { Icone } from '../../ui/icone/icone';
import { DatesSejour } from '../fiche/vrai-prix';

const LONGUEUR_MAX = 1000;

/** « Contacter Nadine » ; sans prénom, « Contacter le propriétaire » ou « Contacter l'agent ». */
export function titreContact(f: Fiche): string {
  const prenom = f.publisher_info.first_name?.trim();
  if (prenom) {
    return $localize`:@@contact.titre:Contacter ${prenom}:prenom:`;
  }
  return f.publisher === 'agent'
    ? $localize`:@@contact.titreAgent:Contacter l'agent`
    : $localize`:@@contact.titreProprietaire:Contacter le propriétaire`;
}

/**
 * Le message prérempli, que la personne peut changer, des questions à ajouter d'un geste, puis WhatsApp ou un appel.
 * Le numéro n'est demandé à l'API qu'au moment du contact : c'est ce qui compte un contact.
 */
@Component({
  selector: 'bn-contact',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="champ" for="contact-message" i18n="@@contact.message">Votre message</label>
    <textarea id="contact-message" rows="6" [attr.maxlength]="longueurMax" [value]="message()" (input)="saisir($event)"></textarea>

    <p class="sous-titre" id="contact-questions" i18n="@@contact.ajouter">Ajouter une question</p>
    <div class="questions" role="group" aria-labelledby="contact-questions">
      @for (q of questions(); track q) {
        <button type="button" class="question" [attr.aria-pressed]="cochees().includes(q)" (click)="basculer(q)">{{ q }}</button>
      }
    </div>

    <div class="actions">
      <button type="button" class="whatsapp" [attr.aria-disabled]="enCours()" (click)="ouvrirWhatsapp()">
        <bn-icone nom="i-chat" /><span i18n="@@contact.whatsapp">Ouvrir WhatsApp</span>
      </button>
      <button type="button" class="appeler" [attr.aria-disabled]="enCours()" (click)="appeler()">
        <bn-icone nom="i-phone" /><span i18n="@@contact.appeler">Appeler</span>
      </button>
    </div>
    @if (erreur(); as e) {
      <p class="erreur" role="alert">{{ e }}</p>
    }
    @if (numero(); as n) {
      <p class="numero" i18n="@@contact.numero">Numéro&nbsp;: <a [href]="'tel:' + n">{{ lisible(n) }}</a></p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 16px 20px 24px;
    }
    .champ {
      display: block;
      margin-bottom: 6px;
      font-size: 14px;
      font-weight: 700;
    }
    textarea {
      box-sizing: border-box;
      display: block;
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: 12px;
      color: var(--ink);
      font: inherit;
      font-size: 15px;
      line-height: 1.45;
      resize: vertical;
    }
    textarea:focus-visible {
      outline: 2px solid var(--green);
      outline-offset: 1px;
    }
    .sous-titre {
      margin: 16px 0 8px;
      color: var(--slate);
      font-size: 13px;
      font-weight: 600;
    }
    .questions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .question {
      min-height: 36px;
      padding: 6px 12px;
      border: 1px solid var(--line);
      border-radius: var(--r-pilule);
      background: #fff;
      color: var(--ink);
      font: inherit;
      font-size: 13.5px;
      text-align: left;
      cursor: pointer;
    }
    .question[aria-pressed='true'] {
      border-color: var(--green);
      background: var(--green-soft);
      color: var(--green-deep);
      font-weight: 600;
    }
    .actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-top: 20px;
    }
    .actions button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      border-radius: 12px;
      font: inherit;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .whatsapp {
      border: 0;
      background: var(--green);
      color: #fff;
    }
    .appeler {
      border: 1px solid var(--line);
      background: #fff;
      color: var(--ink);
    }
    [aria-disabled='true'] {
      opacity: 0.6;
      cursor: progress;
    }
    .erreur {
      margin: 10px 0 0;
      color: var(--red);
      font-size: 13.5px;
      font-weight: 600;
    }
    .numero {
      margin: 12px 0 0;
      font-size: 15px;
    }
    .numero a {
      color: var(--green-deep);
      font-weight: 700;
    }
  `,
})
export class Contact {
  readonly fiche = input.required<Fiche>();
  readonly periode = input.required<Periode>();
  readonly dates = input<DatesSejour | null>(null);

  private readonly api = inject(AnnoncesApi);
  private readonly liens = inject(Liens);
  private readonly locale = inject(LOCALE_ID);

  protected readonly longueurMax = LONGUEUR_MAX;
  protected readonly questions = computed(() => questionsContact(this.periode()));
  /** Les questions cochées, dans l'ordre de la liste. */
  protected readonly cochees = signal<string[]>([]);
  /** Le texte tel que la personne l'a changé ; null tant qu'elle n'y a pas touché. */
  private readonly texte = signal<string | null>(null);
  private readonly messagePropose = computed(() => {
    const f = this.fiche();
    const dates = this.dates();
    const texte = messageWhatsapp(
      {
        // Sans prénom, « Bonjour , je… » devient « Bonjour, je… », dans les deux langues.
        prenom: f.publisher_info.first_name?.trim() ?? '',
        titre: f.title,
        quartier: f.quartier.name,
        reference: f.reference,
        periode: this.periode(),
        arrivee: dates?.arrivee ?? null,
        depart: dates?.depart ?? null,
        questions: this.questions().filter((q) => this.cochees().includes(q)),
      },
      this.locale,
    );
    return texte.replace(/^(\S+) ,/, '$1,');
  });
  protected readonly message = computed(() => this.texte() ?? this.messagePropose());

  protected readonly enCours = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly numero = signal<string | null>(null);

  protected lisible(e164: string): string {
    return telephoneLisible(e164);
  }

  protected saisir(e: Event): void {
    this.texte.set((e.target as HTMLTextAreaElement).value);
  }

  /** Avant toute retouche, le message est recalculé ; après, la question va à la fin, ou en est retirée telle quelle. */
  protected basculer(q: string): void {
    const cochee = this.cochees().includes(q);
    this.cochees.set(cochee ? this.cochees().filter((x) => x !== q) : this.questions().filter((x) => x === q || this.cochees().includes(x)));
    const texte = this.texte();
    if (texte === null) {
      return;
    }
    if (!cochee) {
      this.texte.set(texte.trim() === '' ? q : `${texte.trimEnd()} ${q}`);
    } else if (texte.includes(` ${q}`)) {
      this.texte.set(texte.replace(` ${q}`, ''));
    } else if (texte.includes(q)) {
      this.texte.set(texte.replace(q, ''));
    }
  }

  /** L'onglet s'ouvre tout de suite, au clic ; il ne va vers WhatsApp qu'une fois le numéro reçu, sinon il se referme. */
  protected ouvrirWhatsapp(): void {
    if (this.enCours()) {
      return;
    }
    const fenetre = this.liens.ouvrirFenetre();
    this.demander('whatsapp', (phone) => this.liens.aller(fenetre, lienWhatsapp(phone, this.message())), () => this.liens.fermer(fenetre));
  }

  /** Le numéro s'affiche aussi en clair : sur ordinateur, « Appeler » ne mène souvent nulle part. */
  protected appeler(): void {
    if (this.enCours()) {
      return;
    }
    this.demander('appel', (phone) => {
      this.numero.set(phone);
      this.liens.appeler(phone);
    });
  }

  private demander(canal: 'whatsapp' | 'appel', reussite: (phone: string) => void, echec?: () => void): void {
    this.enCours.set(true);
    this.erreur.set(null);
    this.api.contact(this.fiche().reference, canal).subscribe({
      next: ({ phone }) => {
        this.enCours.set(false);
        reussite(phone);
      },
      error: (e: unknown) => {
        this.enCours.set(false);
        echec?.();
        this.erreur.set(
          erreurDepuis(e).statut === 429
            ? $localize`:@@contact.tropDeDemandes:Trop de demandes. Réessayez dans quelques minutes.`
            : $localize`:@@contact.echec:Le numéro n'a pas pu être obtenu. Vérifiez votre connexion, puis réessayez.`,
        );
      },
    });
  }
}
