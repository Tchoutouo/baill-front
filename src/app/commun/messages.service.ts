import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

export interface Message {
  id: number;
  texte: string;
  type: 'info' | 'erreur';
}

/** Les messages brefs (« Lien copié ») ; rien sur le serveur, où un message n'aurait personne à qui parler. */
@Injectable({ providedIn: 'root' })
export class MessagesService {
  private readonly navigateur = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly liste = signal<Message[]>([]);
  private dernier = 0;

  readonly messages = this.liste.asReadonly();

  afficher(texte: string, type: 'info' | 'erreur' = 'info', duree = 4000): void {
    if (!this.navigateur) {
      return;
    }
    const id = ++this.dernier;
    this.liste.update((liste) => [...liste, { id, texte, type }]);
    setTimeout(() => this.retirer(id), duree);
  }

  retirer(id: number): void {
    this.liste.update((liste) => liste.filter((m) => m.id !== id));
  }
}
