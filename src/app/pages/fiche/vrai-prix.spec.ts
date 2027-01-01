import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Fiche, Periode } from '../../api/modeles';
import { VraiPrix } from './vrai-prix';

const NBSP = '\u00a0';
const FINE = '\u202f';
const fcfa = (montant: string) => `${montant.replace(' ', FINE)}${NBSP}FCFA`;

function fiche(changes: Partial<Fiche> = {}): Fiche {
  return {
    reference: 'BN-2317',
    slug: 'studio-meuble-lumineux',
    title: 'Studio meublé lumineux',
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'bastos', name: 'Bastos', status: 'valide', map: null },
    photo: null,
    price_month: null,
    entry_total: null,
    commission: null,
    price_night: 15000,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
    description: '',
    landmark: null,
    photos: [],
    equipments: [],
    entry: null,
    stay_deposit: 10000,
    publisher_info: { kind: 'proprietaire', first_name: 'Nadine', initial: 'M', member_since: null },
    ...changes,
  };
}

const AU_MOIS: Partial<Fiche> = {
  publisher: 'agent',
  publisher_info: { kind: 'agent', first_name: 'Brice', initial: 'T', member_since: null },
  price_month: 25000,
  entry_total: 100000,
  commission: 25000,
  price_night: null,
  stay_deposit: null,
  entry: { advance_months: 2, advance: 50000, deposit_months: 1, deposit: 25000, commission: 25000, total: 100000 },
};

describe('VraiPrix', () => {
  let changees: ({ arrivee: string; depart: string } | null)[];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-08T09:00:00+01:00'));
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  });

  afterEach(() => vi.useRealTimers());

  async function monter(f: Fiche, periode: Periode, dates: { arrivee: string; depart: string } | null = null): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(VraiPrix);
    fixture.componentRef.setInput('fiche', f);
    fixture.componentRef.setInput('periode', periode);
    fixture.componentRef.setInput('dates', dates);
    changees = [];
    fixture.componentInstance.datesChangees.subscribe((d) => changees.push(d));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function lignes(el: HTMLElement): string[][] {
    return [...el.querySelectorAll('.ligne')].map((l) => [
      l.querySelector('dt')?.textContent?.trim() ?? '',
      l.querySelector('dd')?.textContent?.trim() ?? '',
    ]);
  }

  function champ(el: HTMLElement, nom: 'Arrivée' | 'Départ'): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => l.textContent?.includes(nom));
    return label!.querySelector('input')!;
  }

  async function saisir(el: HTMLElement, nom: 'Arrivée' | 'Départ', valeur: string): Promise<void> {
    const input = champ(el, nom);
    input.value = valeur;
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r));
  }

  it('au mois, avec un agent', async () => {
    const el = await monter(fiche(AU_MOIS), 'mois');
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Le vrai prix');
    expect(el.textContent).toContain("À verser à l'entrée");
    expect(lignes(el)).toEqual([
      ['Loyer', `${fcfa('25 000')} par mois`],
      [`Avance${NBSP}: 2 mois`, fcfa('50 000')],
      [`Caution${NBSP}: 1 mois`, fcfa('25 000')],
      ["Commission de l'agent", fcfa('25 000')],
      ["Total à l'entrée", fcfa('100 000')],
    ]);
    expect(el.querySelector('.ligne.total dt')?.textContent?.trim()).toBe("Total à l'entrée");
  });

  it('propriétaire : pas de ligne de commission', async () => {
    const el = await monter(
      fiche({ ...AU_MOIS, publisher: 'proprietaire', commission: null, entry: { ...AU_MOIS.entry!, commission: 0, total: 75000 } }),
      'mois',
    );
    expect(lignes(el).map((l) => l[0])).toEqual(['Loyer', `Avance${NBSP}: 2 mois`, `Caution${NBSP}: 1 mois`, "Total à l'entrée"]);
  });

  it('à la nuit, avec des dates', async () => {
    const el = await monter(fiche(), 'nuit', { arrivee: '2027-01-08', depart: '2027-01-11' });
    expect(el.querySelector('.prix-nuit')?.textContent?.trim()).toBe(`${fcfa('15 000')} par nuit`);
    expect(el.querySelector('.prix-semaine')).toBeNull();
    expect(champ(el, 'Arrivée').value).toBe('2027-01-08');
    expect(champ(el, 'Départ').value).toBe('2027-01-11');
    expect(lignes(el)).toEqual([
      ['3 nuits', fcfa('45 000')],
      ['Caution', fcfa('10 000')],
      ['À prévoir', fcfa('55 000')],
    ]);
    expect(el.textContent).toContain("C'est le propriétaire qui confirme si les dates sont libres.");
  });

  it('à la nuit, prix à la semaine et agent', async () => {
    const el = await monter(
      fiche({ publisher: 'agent', price_week: 90000, stay_deposit: null }),
      'nuit',
      { arrivee: '2027-01-08', depart: '2027-01-17' },
    );
    expect(el.querySelector('.prix-semaine')?.textContent?.trim()).toBe(`${fcfa('90 000')} la semaine`);
    // Une semaine au prix de la semaine, puis 2 nuits.
    expect(lignes(el)).toEqual([
      ['9 nuits', fcfa('120 000')],
      ['À prévoir', fcfa('120 000')],
    ]);
    expect(el.textContent).toContain("C'est l'agent qui confirme si les dates sont libres.");
  });

  it("sans dates : les champs commencent aujourd'hui", async () => {
    const el = await monter(fiche(), 'nuit');
    expect(el.textContent).toContain('Choisissez vos dates pour voir le total.');
    expect(lignes(el)).toEqual([]);
    expect(champ(el, 'Arrivée').min).toBe('2027-01-08');
    expect(champ(el, 'Départ').min).toBe('2027-01-08');
    expect(champ(el, 'Arrivée').type).toBe('date');
  });

  it("dates à l'envers : un message, aucun total", async () => {
    const el = await monter(fiche(), 'nuit');
    await saisir(el, 'Arrivée', '2027-01-11');
    await saisir(el, 'Départ', '2027-01-08');
    expect(el.textContent).toContain("La date de départ doit suivre celle d'arrivée.");
    expect(el.textContent).not.toContain('À prévoir');
    expect(champ(el, 'Départ').getAttribute('aria-invalid')).toBe('true');
    expect(champ(el, 'Départ').min).toBe('2027-01-11');
    expect(changees).toEqual([]);
  });

  it('plus de 90 nuits : un message, aucun total', async () => {
    const el = await monter(fiche(), 'nuit');
    await saisir(el, 'Arrivée', '2027-01-08');
    await saisir(el, 'Départ', '2027-05-01');
    expect(el.textContent).toContain('90 nuits au plus.');
    expect(el.textContent).not.toContain('À prévoir');
  });

  it("des dates valables vont à la fiche ; les deux champs vidés l'en retirent", async () => {
    const el = await monter(fiche(), 'nuit');
    await saisir(el, 'Arrivée', '2027-01-08');
    expect(changees).toEqual([]);
    await saisir(el, 'Départ', '2027-01-10');
    expect(changees).toEqual([{ arrivee: '2027-01-08', depart: '2027-01-10' }]);
    expect(lignes(el)[0]).toEqual(['2 nuits', fcfa('30 000')]);
    await saisir(el, 'Arrivée', '');
    expect(changees.length).toBe(1);
    await saisir(el, 'Départ', '');
    expect(changees).toEqual([{ arrivee: '2027-01-08', depart: '2027-01-10' }, null]);
  });
});
