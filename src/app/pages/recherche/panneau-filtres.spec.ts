import { Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Equipement, Filtres, Quartier } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { FILTRES_VIDES } from '../../regles/filtres-url';
import { PanneauFiltres, SectionFiltres } from './panneau-filtres';

function quartier(slug: string, name: string): Quartier {
  return { slug, name, aliases: [], map: null, parent: null, neighbors: [], stats: null };
}

const QUARTIERS = [quartier('melen', 'Melen'), quartier('obili', 'Obili'), quartier('etoa-meki', 'Étoa-Meki'), quartier('bastos', 'Bastos')];
const EQUIPEMENTS: Equipement[] = [
  { code: 'forage', label_fr: 'Forage', label_en: 'Borehole' },
  { code: 'wifi', label_fr: 'Wi-Fi', label_en: 'Wi-Fi' },
];

@Component({
  imports: [PanneauFiltres],
  template: `<bn-panneau-filtres [filtres]="filtres" [section]="section" (appliquer)="emis.push($event)" />`,
})
class Hote {
  filtres: Filtres = FILTRES_VIDES;
  section: SectionFiltres | null = null;
  emis: Filtres[] = [];
}

describe('PanneauFiltres', () => {
  let fixture: ComponentFixture<Hote>;
  let el: HTMLElement;
  let chargerEquipements: ReturnType<typeof vi.fn>;

  let quartiersDe: ReturnType<typeof vi.fn>;

  async function afficher(filtres: Partial<Filtres> = {}, section: SectionFiltres | null = null): Promise<void> {
    chargerEquipements = vi.fn();
    quartiersDe = vi.fn((ville: string) => signal(ville === 'douala' ? [quartier('akwa', 'Akwa')] : QUARTIERS));
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        {
          provide: ReferentielService,
          useValue: {
            quartiersDe,
            equipements: signal(EQUIPEMENTS),
            libelleEquipement: (code: string) => EQUIPEMENTS.find((e) => e.code === code)?.label_fr ?? null,
            chargerEquipements,
          },
        },
      ],
    });
    fixture = TestBed.createComponent(Hote);
    fixture.componentInstance.filtres = { ...FILTRES_VIDES, ...filtres };
    fixture.componentInstance.section = section;
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  function champ(libelle: string): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => l.textContent!.trim() === libelle);
    if (!label) {
      throw new Error(`Pas de champ « ${libelle} »`);
    }
    return (label.control ?? label.querySelector('input')) as HTMLInputElement;
  }

  function bouton(texte: string): HTMLButtonElement {
    return [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === texte)!;
  }

  async function taper(libelle: string, valeur: string): Promise<void> {
    const input = champ(libelle);
    input.value = valeur;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function cliquer(cible: HTMLElement): Promise<void> {
    cible.click();
    await fixture.whenStable();
  }

  function emis(): Filtres[] {
    return fixture.componentInstance.emis;
  }

  it('applique les filtres', async () => {
    await afficher();

    await cliquer(champ('Studio'));
    await cliquer(champ('Bastos'));
    await taper('Maximum (FCFA)', '30000');
    await cliquer(bouton('Voir les annonces'));

    expect(emis()).toEqual([{ ...FILTRES_VIDES, type: 'studio', quartier: ['bastos'], max: 30000, periode: 'mois' }]);
  });

  it("maximum sous le minimum : message, rien n'est émis", async () => {
    await afficher();

    await taper('Minimum (FCFA)', '50000');
    await taper('Maximum (FCFA)', '20000');
    await cliquer(bouton('Voir les annonces'));

    expect(el.textContent).toContain('Le maximum doit dépasser le minimum.');
    expect(emis()).toEqual([]);
    const max = champ('Maximum (FCFA)');
    expect(max.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(max.getAttribute('aria-describedby')!.split(' ').at(-1)!)!.textContent).toContain('Le maximum doit dépasser');
    expect(document.activeElement).toBe(max);

    await taper('Maximum (FCFA)', '50000');
    expect(el.textContent).not.toContain('Le maximum doit dépasser le minimum.');
    await cliquer(bouton('Voir les annonces'));
    expect(emis()).toEqual([{ ...FILTRES_VIDES, min: 50000, max: 50000 }]);
  });

  it('les montants se tapent avec ou sans espaces', async () => {
    await afficher();

    await taper('Minimum (FCFA)', '20 000');
    await taper('Maximum (FCFA)', ' 45.000 ');
    await cliquer(bouton('Voir les annonces'));

    expect(emis()[0]).toEqual({ ...FILTRES_VIDES, min: 20000, max: 45000 });
  });

  it('les dates seulement à la nuit', async () => {
    await afficher({ periode: 'mois' });

    expect([...el.querySelectorAll('label')].some((l) => l.textContent!.trim() === 'Arrivée')).toBe(false);
    expect(el.textContent).toContain('Prix par mois');
  });

  it('à la nuit : les dates, et leurs erreurs', async () => {
    await afficher({ periode: 'nuit' });
    expect(el.textContent).toContain('Prix par nuit');
    expect(champ('Arrivée').type).toBe('date');

    await taper('Arrivée', '2027-01-10');
    await taper('Départ', '2027-01-10');
    await cliquer(bouton('Voir les annonces'));
    expect(el.textContent).toContain("La date de départ doit suivre celle d'arrivée.");

    await taper('Départ', '2027-04-20');
    expect(el.textContent).toContain('90 nuits au plus.');

    await taper('Départ', '');
    expect(el.textContent).toContain('Choisissez aussi la date de départ.');
    expect(emis()).toEqual([]);

    await taper('Départ', '2027-01-13');
    await cliquer(bouton('Voir les annonces'));
    expect(emis()).toEqual([{ ...FILTRES_VIDES, periode: 'nuit', arrivee: '2027-01-10', depart: '2027-01-13' }]);
  });

  it('un départ sans arrivée est signalé aussi', async () => {
    await afficher({ periode: 'nuit' });

    await taper('Départ', '2027-01-13');
    await cliquer(bouton('Voir les annonces'));

    expect(el.textContent).toContain("Choisissez aussi la date d'arrivée.");
    expect(emis()).toEqual([]);
  });

  it("Effacer garde l'onglet", async () => {
    await afficher({ periode: 'nuit', type: 'studio', quartier: ['melen'], max: 30000, arrivee: '2027-01-10', depart: '2027-01-13' });

    await cliquer(bouton('Effacer'));

    expect(emis()).toEqual([{ ...FILTRES_VIDES, periode: 'nuit' }]);
  });

  it('à Douala : les quartiers de Douala, et la ville gardée en appliquant comme en effaçant', async () => {
    await afficher({ ville: 'douala', type: 'studio' });
    expect(quartiersDe).toHaveBeenCalledWith('douala');
    expect([...el.querySelectorAll<HTMLElement>('[data-section="quartier"] li label')].map((l) => l.textContent!.trim())).toEqual(['Akwa']);

    await cliquer(bouton('Voir les annonces'));
    await cliquer(bouton('Effacer'));
    expect(emis()).toEqual([
      { ...FILTRES_VIDES, ville: 'douala', type: 'studio' },
      { ...FILTRES_VIDES, ville: 'douala' },
    ]);
  });

  it("les filtres de l'adresse sont repris à l'ouverture", async () => {
    await afficher({ type: 'chambre', meuble: false, quartier: ['melen'], min: 20000, equipements: ['forage'] });

    expect(champ('Chambre').checked).toBe(true);
    expect(champ('Non meublé').checked).toBe(true);
    expect(champ('Melen').checked).toBe(true);
    expect(champ('Bastos').checked).toBe(false);
    expect(champ('Minimum (FCFA)').value).toBe('20000');
    expect(champ('Forage').checked).toBe(true);

    await cliquer(bouton('Voir les annonces'));
    expect(emis()).toEqual([{ ...FILTRES_VIDES, type: 'chambre', meuble: false, quartier: ['melen'], min: 20000, equipements: ['forage'] }]);
  });

  it('les quartiers, triés par nom ; la recherche ignore accents et majuscules et garde les cases cochées', async () => {
    await afficher();
    const quartiers = () => [...el.querySelectorAll<HTMLElement>('[data-section="quartier"] li:not([hidden]) label')].map((l) => l.textContent!.trim());
    expect(quartiers()).toEqual(['Bastos', 'Étoa-Meki', 'Melen', 'Obili']);

    await cliquer(champ('Melen'));
    await taper('Chercher un quartier', 'ETOA');
    expect(quartiers()).toEqual(['Étoa-Meki']);

    await cliquer(bouton('Voir les annonces'));
    expect(emis()[0].quartier).toEqual(['melen']);
  });

  it('les équipements sont demandés à l’ouverture, et se cochent', async () => {
    await afficher();

    expect(chargerEquipements).toHaveBeenCalled();
    await cliquer(champ('Wi-Fi'));
    await cliquer(champ('Forage'));
    await cliquer(champ('Wi-Fi'));
    await cliquer(bouton('Voir les annonces'));

    expect(emis()[0].equipements).toEqual(['forage']);
  });

  it('« Peu importe » et « Tous » retirent le filtre', async () => {
    await afficher({ type: 'maison', meuble: true });

    await cliquer(champ('Tous'));
    await cliquer(champ('Peu importe'));
    await cliquer(bouton('Voir les annonces'));

    expect(emis()).toEqual([FILTRES_VIDES]);
  });

  it('la section demandée reçoit le focus', async () => {
    await afficher({ max: 40000 }, 'prix');
    expect(document.activeElement).toBe(champ('Minimum (FCFA)'));

    TestBed.resetTestingModule();
    await afficher({ type: 'studio' }, 'type');
    expect(document.activeElement).toBe(champ('Studio'));

    TestBed.resetTestingModule();
    await afficher({ quartier: ['melen'] }, 'quartier');
    expect(document.activeElement).toBe(champ('Chercher un quartier'));
  });
});
