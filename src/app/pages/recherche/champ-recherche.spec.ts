import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { EMPTY, Observable, of, Subject, throwError } from 'rxjs';
import { ErreurApi } from '../../api/erreurs';
import { Comprehension } from '../../api/modeles';
import { RechercheApi } from '../../api/recherche.api';
import { VilleChoisie } from '../../commun/ville-choisie.service';
import { VoixService } from '../../commun/voix.service';
import { ChampRecherche } from './champ-recherche';

const COMPRIS: Comprehension = {
  filters: {
    periode: null,
    type: null,
    meuble: null,
    quartier: [{ slug: 'melen', name: 'Melen' }],
    min: null,
    max: null,
    arrivee: null,
    depart: null,
    nuits: null,
    equipements: [],
    non_compris: '',
  },
  source: 'regles',
  tabs: { mois: 12, nuit: 1 },
  ville: 'yaounde',
};

interface Montage {
  fixture: ComponentFixture<ChampRecherche>;
  e: HTMLElement;
  comprendre: ReturnType<typeof vi.fn>;
  navigate: ReturnType<typeof vi.spyOn>;
}

async function monter(
  options: { reponse?: () => Observable<Comprehension>; voix?: Partial<VoixService>; exemples?: boolean; ville?: string } = {},
): Promise<Montage> {
  const comprendre = vi.fn(options.reponse ?? (() => of(COMPRIS)));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: RechercheApi, useValue: { comprendre } },
      { provide: VilleChoisie, useValue: { slug: signal(options.ville ?? 'yaounde'), choisir: vi.fn() } },
      { provide: VoixService, useValue: { disponible: signal(false), ecouter: () => EMPTY, arreter: vi.fn(), ...options.voix } },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(ChampRecherche);
  if (options.exemples) {
    fixture.componentRef.setInput('exemples', true);
  }
  await fixture.whenStable();
  return { fixture, e: fixture.nativeElement, comprendre, navigate };
}

function taper(e: HTMLElement, texte: string): void {
  const champ = e.querySelector('input')!;
  champ.value = texte;
  champ.dispatchEvent(new Event('input'));
}

function bouton(e: HTMLElement, texte: string): HTMLButtonElement | undefined {
  return [...e.querySelectorAll('button')].find((b) => b.textContent?.trim() === texte);
}

describe('ChampRecherche', () => {
  it('compact (page des résultats) : l’hôte porte la classe qui le met sur une ligne au téléphone', async () => {
    const { fixture } = await monter();
    expect(fixture.nativeElement.classList.contains('compact')).toBe(false);

    fixture.componentRef.setInput('compact', true);
    await fixture.whenStable();

    expect(fixture.nativeElement.classList.contains('compact')).toBe(true);
  });

  it('un champ de recherche nommé', async () => {
    const { e } = await monter();
    const champ = e.querySelector('input')!;
    expect(champ.type).toBe('search');
    expect(champ.getAttribute('enterkeyhint')).toBe('search');
    expect(champ.getAttribute('autocomplete')).toBe('off');
    expect(champ.maxLength).toBe(200);
    expect(champ.closest('label')?.textContent).toContain('Décrivez le logement que vous cherchez');
    expect(e.querySelector('form')?.getAttribute('role')).toBe('search');
  });

  it('la phrase est comprise dans la ville choisie', async () => {
    const { fixture, e, comprendre } = await monter({ ville: 'douala' });
    taper(e, 'studio à Akwa');
    e.querySelector('form')!.requestSubmit();
    await fixture.whenStable();
    expect(comprendre).toHaveBeenCalledWith('studio à Akwa', 'douala');
  });

  it('comprend la phrase puis ouvre les résultats', async () => {
    const { fixture, e, comprendre, navigate } = await monter();
    taper(e, 'chambre à Melen');
    e.querySelector('form')!.requestSubmit();
    await fixture.whenStable();
    expect(comprendre).toHaveBeenCalledWith('chambre à Melen', 'yaounde');
    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { q: 'chambre à Melen', periode: 'mois', quartier: 'melen' } });
  });

  it("sans réponse de l'API, la recherche part quand même", async () => {
    const { fixture, e, navigate } = await monter({ reponse: () => throwError(() => new ErreurApi(0, 'reseau', 'injoignable')) });
    taper(e, 'chambre à Melen');
    e.querySelector('form')!.requestSubmit();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { q: 'chambre à Melen', periode: 'mois', nc: 'chambre à Melen' } });
  });

  it("une phrase vide ouvre les résultats au mois, sans appeler l'API", async () => {
    const { fixture, e, comprendre, navigate } = await monter();
    taper(e, '   ');
    e.querySelector('form')!.requestSubmit();
    await fixture.whenStable();
    expect(comprendre).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { periode: 'mois' } });
  });

  it('à Douala, une phrase vide ouvre les résultats de Douala', async () => {
    const { fixture, e, navigate } = await monter({ ville: 'douala' });
    taper(e, '');
    e.querySelector('form')!.requestSubmit();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { ville: 'douala', periode: 'mois' } });
  });

  it("à Douala, sans réponse de l'API, la recherche part quand même à Douala", async () => {
    const { fixture, e, navigate } = await monter({ ville: 'douala', reponse: () => throwError(() => new ErreurApi(0, 'reseau', 'injoignable')) });
    taper(e, 'chambre à Akwa');
    e.querySelector('form')!.requestSubmit();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/recherche'], {
      queryParams: { ville: 'douala', q: 'chambre à Akwa', periode: 'mois', nc: 'chambre à Akwa' },
    });
  });

  it("pendant l'appel : bouton désactivé, « Recherche… », aria-busy", async () => {
    const reponse = new Subject<Comprehension>();
    const { fixture, e, navigate } = await monter({ reponse: () => reponse });
    taper(e, 'studio');
    e.querySelector('form')!.requestSubmit();
    fixture.detectChanges();
    const envoyer = e.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(envoyer.disabled).toBe(true);
    expect(envoyer.textContent?.trim()).toBe('Recherche…');
    expect(e.querySelector('form')?.getAttribute('aria-busy')).toBe('true');
    expect(navigate).not.toHaveBeenCalled();

    reponse.next(COMPRIS);
    reponse.complete();
    await fixture.whenStable();
    expect(envoyer.disabled).toBe(false);
    expect(envoyer.textContent?.trim()).toBe('Chercher');
    expect(e.querySelector('form')?.getAttribute('aria-busy')).toBe('false');
    expect(navigate).toHaveBeenCalled();
  });

  it("le micro n'apparaît que si la voix est disponible", async () => {
    const sans = await monter();
    expect(sans.e.querySelector('button.micro')).toBeNull();
    TestBed.resetTestingModule();
    const avec = await monter({ voix: { disponible: signal(true) } });
    const micro = avec.e.querySelector('button.micro')!;
    expect(micro.getAttribute('aria-label')).toBe('Dicter la recherche');
    expect(micro.getAttribute('aria-pressed')).toBe('false');
  });

  it('la dictée remplit le champ sans lancer la recherche', async () => {
    const dictee = new Subject<string>();
    const { fixture, e, comprendre, navigate } = await monter({ voix: { disponible: signal(true), ecouter: () => dictee } });
    const micro = e.querySelector<HTMLButtonElement>('button.micro')!;
    micro.click();
    fixture.detectChanges();
    expect(micro.getAttribute('aria-pressed')).toBe('true');
    // Un bouton à bascule garde son libellé.
    expect(micro.getAttribute('aria-label')).toBe('Dicter la recherche');

    dictee.next('studio');
    dictee.next('studio à Bastos');
    dictee.complete();
    await fixture.whenStable();
    expect(e.querySelector('input')!.value).toBe('studio à Bastos');
    expect(micro.getAttribute('aria-pressed')).toBe('false');
    expect(comprendre).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('un second appui arrête la dictée', async () => {
    const arreter = vi.fn();
    const { fixture, e } = await monter({ voix: { disponible: signal(true), ecouter: () => new Subject<string>(), arreter } });
    const micro = e.querySelector<HTMLButtonElement>('button.micro')!;
    micro.click();
    fixture.detectChanges();
    micro.click();
    expect(arreter).toHaveBeenCalled();
  });

  it('un exemple lance la recherche', async () => {
    const { fixture, e, comprendre } = await monter({ exemples: true });
    expect(bouton(e, 'Studio meublé à Bastos pour le week-end')).toBeDefined();
    bouton(e, 'Appartement à Odza avec forage')!.click();
    await fixture.whenStable();
    expect(e.querySelector('input')!.value).toBe('Appartement à Odza avec forage');
    expect(comprendre).toHaveBeenCalledWith('Appartement à Odza avec forage', 'yaounde');
  });

  it('sans exemples par défaut', async () => {
    const { e } = await monter();
    expect(bouton(e, 'Appartement à Odza avec forage')).toBeUndefined();
  });

  it('la phrase donnée remplit le champ', async () => {
    const { fixture, e } = await monter();
    fixture.componentRef.setInput('phrase', 'studio à Bastos');
    await fixture.whenStable();
    expect(e.querySelector('input')!.value).toBe('studio à Bastos');
  });
});
