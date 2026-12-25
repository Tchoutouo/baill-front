// Préparé avant chaque fichier de tests (angular.json, test.options.setupFiles).

// jsdom connaît <dialog> mais ne sait pas encore l'ouvrir en modale : showModal() et close() y manquent.
// Ici, une modale ouverte est un <dialog open>, et close() envoie l'évènement « close » comme un navigateur.
const dialogue = HTMLDialogElement.prototype as HTMLDialogElement & Partial<Pick<HTMLDialogElement, 'showModal' | 'close'>>;
if (typeof dialogue.showModal !== 'function') {
  dialogue.showModal = function (this: HTMLDialogElement): void {
    this.open = true;
  };
  dialogue.close = function (this: HTMLDialogElement): void {
    if (this.open) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    }
  };
}
