import { Component, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Feuille } from './feuille';

@Component({
  imports: [Feuille],
  template: `
    <button type="button" class="declencheur" (click)="feuille.ouvrir()">Ouvrir</button>
    <bn-feuille #feuille titre="Filtres" (fermee)="fermetures = fermetures + 1">
      <p class="contenu-projete">Contenu</p>
    </bn-feuille>
  `,
})
class Hote {
  readonly feuille = viewChild.required(Feuille);
  fermetures = 0;
}

describe('Feuille', () => {
  let fixture: ComponentFixture<Hote>;
  let el: HTMLElement;
  let dialogue: HTMLDialogElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Hote);
    await fixture.whenStable();
    el = fixture.nativeElement;
    dialogue = el.querySelector('dialog')!;
  });

  function ouvrir(): void {
    const declencheur = el.querySelector<HTMLButtonElement>('.declencheur')!;
    declencheur.focus();
    declencheur.click();
  }

  it("s'ouvre en modale et se ferme par le bouton", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');

    fixture.componentInstance.feuille().ouvrir();

    expect(showModal).toHaveBeenCalled();
    expect(dialogue.open).toBe(true);

    el.querySelector<HTMLButtonElement>('button[aria-label="Fermer"]')!.click();

    expect(dialogue.open).toBe(false);
    expect(fixture.componentInstance.fermetures).toBe(1);
  });

  it('le titre nomme la feuille, le contenu y est projeté', () => {
    const titre = el.querySelector('dialog h2')!;

    expect(titre.textContent!.trim()).toBe('Filtres');
    expect(dialogue.getAttribute('aria-labelledby')).toBe(titre.id);
    expect(titre.id).not.toBe('');
    expect(dialogue.querySelector('.contenu-projete')).not.toBeNull();
  });

  it('se ferme par un clic sur le fond, pas par un clic dans la feuille', () => {
    ouvrir();

    const contenu = el.querySelector<HTMLElement>('.contenu-projete')!;
    contenu.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    contenu.click();
    expect(dialogue.open).toBe(true);

    // Un appui dans la feuille relâché sur le fond (une sélection de texte) ne ferme pas non plus.
    contenu.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    dialogue.click();
    expect(dialogue.open).toBe(true);

    dialogue.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    dialogue.click();
    expect(dialogue.open).toBe(false);
    expect(fixture.componentInstance.fermetures).toBe(1);
  });

  it('le focus revient au bouton qui l’a ouverte', () => {
    ouvrir();
    el.querySelector<HTMLButtonElement>('button[aria-label="Fermer"]')!.focus();

    fixture.componentInstance.feuille().fermer();

    expect(document.activeElement).toBe(el.querySelector('.declencheur'));
  });

  it('Échap : le navigateur ferme la modale, la feuille le signale et rend le focus', () => {
    ouvrir();

    dialogue.close();

    expect(fixture.componentInstance.fermetures).toBe(1);
    expect(document.activeElement).toBe(el.querySelector('.declencheur'));
  });
});
