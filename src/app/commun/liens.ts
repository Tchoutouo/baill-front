import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';

/**
 * La seule pièce qui ouvre des fenêtres ou quitte la page (WhatsApp, appel) ; les tests la remplacent par un faux.
 */
@Injectable({ providedIn: 'root' })
export class Liens {
  private readonly document = inject(DOCUMENT);

  /**
   * Un onglet vide, à ouvrir au moment même du clic : ouvert après une attente, le navigateur le bloquerait.
   * Il ne garde aucun lien vers cette page.
   */
  ouvrirFenetre(): Window | null {
    const fenetre = this.document.defaultView?.open('', '_blank') ?? null;
    if (fenetre) {
      fenetre.opener = null;
    }
    return fenetre;
  }

  /** Mène l'onglet ouvert à l'adresse ; s'il n'a pas pu s'ouvrir (ou a été fermé), la page elle-même y va. */
  aller(fenetre: Window | null, url: string): void {
    if (fenetre && !fenetre.closed) {
      fenetre.location.href = url;
    } else {
      this.document.location.href = url;
    }
  }

  fermer(fenetre: Window | null): void {
    fenetre?.close();
  }

  appeler(e164: string): void {
    this.document.location.href = `tel:${e164}`;
  }
}
