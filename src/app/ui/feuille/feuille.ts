import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Icone } from '../icone/icone';

let suivant = 0;

/**
 * Une feuille modale : un <dialog> ouvert par showModal(), qui garde le focus et se ferme par Échap, par « Fermer »
 * ou par un clic sur le fond ; le focus revient alors au bouton qui l'a ouverte. Sous 900 px elle monte du bas ;
 * à partir de 900 px, c'est un panneau de 420 px à droite.
 */
@Component({
  selector: 'bn-feuille',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialogue [attr.aria-labelledby]="idTitre" (close)="fermeture()" (pointerdown)="appui($event)" (click)="clic($event)">
      <div class="cadre">
        <header>
          <h2 [id]="idTitre">{{ titre() }}</h2>
          <button type="button" class="fermer" (click)="fermer()" aria-label="Fermer" i18n-aria-label="@@feuille.fermer">
            <bn-icone nom="i-close" />
          </button>
        </header>
        <div class="corps"><ng-content /></div>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      box-sizing: border-box;
      margin: auto auto 0;
      padding: 0;
      width: 100%;
      max-width: 100%;
      max-height: 90dvh;
      border: 0;
      border-radius: 22px 22px 0 0;
      background: #fff;
      color: var(--ink);
      box-shadow: var(--ombre);
      overflow: hidden;
    }
    dialog[open] {
      display: flex;
      animation: monter 0.22s ease-out;
    }
    dialog::backdrop {
      background: rgba(20, 42, 30, 0.45);
    }
    .cadre {
      display: flex;
      flex-direction: column;
      width: 100%;
      min-height: 0;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px 12px 20px;
      border-bottom: 1px solid var(--line);
    }
    h2 {
      margin: 0;
      font-family: var(--f-display);
      font-size: 20px;
      font-weight: 700;
    }
    .fermer {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      margin: -4px -6px -4px 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--ink);
      font-size: 20px;
      cursor: pointer;
    }
    .fermer:hover {
      background: var(--bg);
    }
    .fermer:focus-visible {
      outline: 3px solid var(--green);
      outline-offset: 2px;
    }
    .corps {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    @keyframes monter {
      from {
        transform: translateY(100%);
      }
    }
    @keyframes glisser {
      from {
        transform: translateX(100%);
      }
    }
    @media (min-width: 900px) {
      dialog {
        margin: 0 0 0 auto;
        width: 420px;
        height: 100dvh;
        max-height: 100dvh;
        border-radius: 22px 0 0 22px;
      }
      dialog[open] {
        animation-name: glisser;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      dialog[open] {
        animation: none;
      }
    }
  `,
})
export class Feuille {
  /** Le titre de la feuille, qui la nomme pour les lecteurs d'écran. */
  readonly titre = input.required<string>();
  readonly fermee = output<void>();

  protected readonly idTitre = `feuille-titre-${++suivant}`;
  private readonly document = inject(DOCUMENT);
  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');
  private declencheur: HTMLElement | null = null;
  private appuiSurLeFond = false;

  ouvrir(): void {
    const dialogue = this.dialogue().nativeElement;
    if (dialogue.open) {
      return;
    }
    const actif = this.document.activeElement;
    this.declencheur = actif instanceof HTMLElement && actif !== this.document.body ? actif : null;
    dialogue.showModal();
  }

  fermer(): void {
    this.dialogue().nativeElement.close();
  }

  /** Après toute fermeture (Échap, bouton, fond, fermer()) : le signaler, puis rendre le focus. */
  protected fermeture(): void {
    this.fermee.emit();
    const declencheur = this.declencheur;
    this.declencheur = null;
    if (declencheur?.isConnected) {
      declencheur.focus();
    }
  }

  /** Un clic sur le fond tombe sur le <dialog> lui-même : le cadre le couvre partout ailleurs. */
  protected appui(e: Event): void {
    this.appuiSurLeFond = e.target === this.dialogue().nativeElement;
  }

  /** Seulement si l'appui a commencé sur le fond : une sélection de texte relâchée dehors ne ferme rien. */
  protected clic(e: Event): void {
    if (e.target === this.dialogue().nativeElement && this.appuiSurLeFond) {
      this.fermer();
    }
    this.appuiSurLeFond = false;
  }
}
