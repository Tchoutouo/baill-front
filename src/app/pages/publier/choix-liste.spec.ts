import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChoixListe, EntreeListe } from './choix-liste';

const QUARTIERS: EntreeListe[] = [
  { slug: 'melen', nom: 'Melen' },
  { slug: 'bastos', nom: 'Bastos' },
  { slug: 'etoa-meki', nom: 'Étoa-Méki' },
];

@Component({
  imports: [ChoixListe],
  template: `
    <bn-choix-liste
      idChamp="essai"
      libelleListe="Quartiers"
      placeholder="Chercher un quartier"
      messageAucun="Aucun quartier ne correspond. Vérifiez l'orthographe."
      [entrees]="entrees()"
      [(value)]="valeur"
      [libelleAutre]="libelleAutre()"
      (autre)="autres.set(autres() + 1)"
      (touch)="touches.set(touches() + 1)"
    />
  `,
})
class Hote {
  readonly entrees = signal(QUARTIERS);
  readonly valeur = signal<string | null>(null);
  readonly libelleAutre = signal<string | null>(null);
  readonly autres = signal(0);
  readonly touches = signal(0);
}

describe('ChoixListe', () => {
  let fixture: ComponentFixture<Hote>;
  let el: HTMLElement;

  async function monter(changer: (h: Hote) => void = () => {}): Promise<Hote> {
    fixture = TestBed.createComponent(Hote);
    changer(fixture.componentInstance);
    el = fixture.nativeElement;
    await fixture.whenStable();
    return fixture.componentInstance;
  }

  const champ = () => el.querySelector<HTMLInputElement>('input')!;
  const options = () => [...el.querySelectorAll<HTMLElement>('[role="option"]')].map((o) => o.textContent?.trim());
  async function taper(texte: string): Promise<void> {
    champ().value = texte;
    champ().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }
  async function touche(key: string): Promise<KeyboardEvent> {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    champ().dispatchEvent(e);
    await fixture.whenStable();
    return e;
  }

  it('la liste par ordre alphabétique, le champ et la liste reliés', async () => {
    await monter();
    expect(options()).toEqual(['Bastos', 'Étoa-Méki', 'Melen']);
    expect(champ().id).toBe('essai');
    expect(champ().getAttribute('placeholder')).toBe('Chercher un quartier');
    const liste = el.querySelector('[role="listbox"]')!;
    expect(champ().getAttribute('aria-controls')).toBe(liste.id);
    expect(liste.getAttribute('aria-label')).toBe('Quartiers');
  });

  it('recherche sans accents, flèches et Entrée', async () => {
    const h = await monter();
    await taper('etoa');
    expect(options()).toEqual(['Étoa-Méki']);
    await touche('ArrowDown');
    const entree = await touche('Enter');
    expect(entree.defaultPrevented).toBe(true);
    expect(h.valeur()).toBe('etoa-meki');
    expect(champ().value).toBe('Étoa-Méki');
    expect(el.querySelector('[role="option"][aria-selected="true"]')?.textContent?.trim()).toBe('Étoa-Méki');
  });

  it('le nom complet tapé choisit ; un autre texte annule le choix', async () => {
    const h = await monter();
    await taper('melen');
    expect(h.valeur()).toBe('melen');
    await taper('mel');
    expect(h.valeur()).toBeNull();
  });

  it('une valeur venue d’ailleurs met son nom dans le champ', async () => {
    const h = await monter((x) => x.valeur.set('bastos'));
    expect(champ().value).toBe('Bastos');
    h.valeur.set('melen');
    await fixture.whenStable();
    expect(champ().value).toBe('Melen');
  });

  it('rien ne correspond : le message', async () => {
    await monter();
    await taper('zzz');
    expect(options()).toEqual([]);
    expect(el.querySelector('.aucun')?.textContent?.trim()).toBe("Aucun quartier ne correspond. Vérifiez l'orthographe.");
  });

  it('libelleAutre : la dernière option, seule quand rien ne correspond ; la choisir émet autre', async () => {
    const h = await monter((x) => x.libelleAutre.set("Mon quartier n'est pas dans la liste"));
    expect(options()).toEqual(['Bastos', 'Étoa-Méki', 'Melen', "Mon quartier n'est pas dans la liste"]);
    await taper('zzz');
    expect(options()).toEqual(["Mon quartier n'est pas dans la liste"]);
    // Aux flèches aussi : elle est la seule à mettre en avant, Entrée la choisit.
    await touche('ArrowDown');
    await touche('Enter');
    expect(h.autres()).toBe(1);
    el.querySelector<HTMLElement>('[role="option"]')!.click();
    await fixture.whenStable();
    expect(h.autres()).toBe(2);
    expect(h.valeur()).toBeNull();
  });

  it('sans libelleAutre : pas d’option en plus', async () => {
    await monter();
    expect(options()).not.toContain("Mon quartier n'est pas dans la liste");
  });
});
