import { Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Ville } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { ChoixVille } from './choix-ville';

const CAMEROUN = { code: 'CM', name: 'Cameroun' };
const VILLES: Ville[] = [
  { slug: 'yaounde', name: 'Yaoundé', has_map: true, country: CAMEROUN, listings: 12 },
  { slug: 'garoua', name: 'Garoua', has_map: false, country: CAMEROUN, listings: 0 },
  { slug: 'douala', name: 'Douala', has_map: false, country: CAMEROUN, listings: 1 },
];
const LIBREVILLE: Ville = { slug: 'libreville', name: 'Libreville', has_map: false, country: { code: 'GA', name: 'Gabon' }, listings: 3 };

@Component({
  imports: [ChoixVille],
  template: `<bn-choix-ville [ville]="ville" (choisie)="choisies.push($event)" />`,
})
class Hote {
  ville = 'yaounde';
  choisies: string[] = [];
}

const espaces = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();

describe('ChoixVille', () => {
  let fixture: ComponentFixture<Hote>;
  let el: HTMLElement;

  async function monter(villes: Ville[] = VILLES): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: ReferentielService, useValue: { villes: signal(villes) } },
      ],
    });
    fixture = TestBed.createComponent(Hote);
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const bouton = () => el.querySelector<HTMLButtonElement>('button.ville')!;
  const lignes = () => [...el.querySelectorAll('dialog li')].map((li) => espaces(li.textContent));

  it('le bouton dit la ville et son rôle', async () => {
    await monter();
    expect(espaces(bouton().textContent)).toBe('Yaoundé');
    expect(bouton().getAttribute('aria-label')).toBe('Changer de ville, actuellement Yaoundé');
  });

  it("la feuille liste les villes par nom, avec leur nombre d'annonces", async () => {
    await monter();
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    bouton().click();
    await fixture.whenStable();
    expect(showModal).toHaveBeenCalled();
    expect(espaces(el.querySelector('dialog h2')?.textContent)).toBe('Choisir une ville');
    expect(lignes()).toEqual(['Douala 1 annonce', 'Garoua Aucune annonce', 'Yaoundé 12 annonces']);
    // Un seul pays : aucun titre de pays.
    expect(el.querySelectorAll('dialog h3').length).toBe(0);
  });

  it('toucher une ville la choisit et ferme la feuille', async () => {
    await monter();
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close');
    bouton().click();
    const douala = [...el.querySelectorAll<HTMLButtonElement>('dialog li button')].find((b) => b.textContent?.includes('Douala'))!;
    douala.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.choisies).toEqual(['douala']);
    expect(close).toHaveBeenCalled();
  });

  it('la ville en cours est marquée', async () => {
    await monter();
    const courante = [...el.querySelectorAll<HTMLButtonElement>('dialog li button')].filter((b) => b.getAttribute('aria-current') === 'true');
    expect(courante.map((b) => espaces(b.textContent))).toEqual(['Yaoundé 12 annonces']);
  });

  it('deux pays : les villes groupées sous le nom de leur pays', async () => {
    await monter([...VILLES, LIBREVILLE]);
    expect([...el.querySelectorAll('dialog h3')].map((h) => espaces(h.textContent))).toEqual(['Cameroun', 'Gabon']);
    expect(lignes()).toEqual(['Douala 1 annonce', 'Garoua Aucune annonce', 'Yaoundé 12 annonces', 'Libreville 3 annonces']);
  });

  it('sans liste des villes, pas de sélecteur', async () => {
    await monter([]);
    expect(el.querySelector('button.ville')).toBeNull();
  });
});
