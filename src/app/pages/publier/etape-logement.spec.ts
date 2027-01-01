import { Component, computed, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { Quartier, Ville } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MODELE_VIDE, ModeleAnnonce, schemaAnnonce } from '../../regles/annonce-form';
import { QUARTIERS, referentielFactice, VILLES } from '../../../testing/referentiel';
import { EtapeLogement } from './etape-logement';

const quartier = (slug: string, name: string, aliases: string[] = []): Quartier => ({ slug, name, aliases, map: null, parent: null, neighbors: [], stats: null });

const GAROUA: Ville = { slug: 'garoua', name: 'Garoua', has_map: false, country: { code: 'CM', name: 'Cameroun' }, listings: 0 };
const TOUTES: Ville[] = [...VILLES, GAROUA];
const LISTES: Record<string, Quartier[]> = {
  yaounde: QUARTIERS,
  douala: [quartier('akwa', 'Akwa'), quartier('bonamoussadi', 'Bonamoussadi', ['Bonamousadi'])],
  garoua: [],
};

@Component({
  imports: [EtapeLogement],
  template: `<bn-etape-logement [champs]="f" [villeFixe]="villeFixe()" />`,
})
class Hote {
  readonly modele = signal<ModeleAnnonce>({ ...MODELE_VIDE, equipments: [] });
  readonly f = form(this.modele, schemaAnnonce);
  readonly villeFixe = signal(false);
}

describe('EtapeLogement', () => {
  let fixture: ComponentFixture<Hote>;
  let el: HTMLElement;
  let hote: Hote;

  async function monter(depart: Partial<ModeleAnnonce> = {}, villeFixe = false): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        {
          provide: ReferentielService,
          useValue: {
            ...referentielFactice(),
            villes: signal(TOUTES),
            ville: (slug: string) => TOUTES.find((v) => v.slug === slug),
            nomVille: (slug: string) => TOUTES.find((v) => v.slug === slug)?.name ?? slug,
            quartiersDe: (ville: string) => signal(LISTES[ville] ?? []),
            quartiersCharges: (_ville: string) => computed(() => true),
            erreurQuartiers: (_ville: string) => signal(false),
            nomQuartier: (ville: string, slug: string) => LISTES[ville]?.find((q) => q.slug === slug)?.name ?? null,
          },
        },
      ],
    });
    fixture = TestBed.createComponent(Hote);
    hote = fixture.componentInstance;
    hote.modele.set({ ...MODELE_VIDE, equipments: [], ...depart });
    hote.villeFixe.set(villeFixe);
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  function champ(nom: string): HTMLInputElement | null {
    const label = [...el.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
    return (label?.control as HTMLInputElement | null) ?? null;
  }
  /** Les options de la liste liée au champ de ce nom. */
  function options(nom: string): HTMLElement[] {
    const id = champ(nom)?.getAttribute('aria-controls');
    return id ? [...el.querySelectorAll<HTMLElement>(`[id="${id}"] [role="option"]`)] : [];
  }
  async function prendre(nom: string, option: string): Promise<void> {
    const o = options(nom).find((x) => propre(x.textContent) === option);
    if (!o) {
      throw new Error(`Pas d'option « ${option} » dans « ${nom} »`);
    }
    o.click();
    await stable();
  }
  async function taper(nom: string, valeur: string, quitter = true): Promise<void> {
    const c = champ(nom)!;
    c.value = valeur;
    c.dispatchEvent(new Event('input'));
    if (quitter) {
      c.dispatchEvent(new Event('blur'));
    }
    await stable();
  }
  const valeurs = () => ({ ville: hote.modele().ville, quartier: hote.modele().quartier, quartier_propose: hote.modele().quartier_propose });
  const annonce = () => propre(el.querySelector('[aria-live="polite"].annonce-quartier')?.textContent);

  it('le champ « Ville » montre la ville du modèle, avant « Quartier » ; choisir Garoua vide le quartier', async () => {
    await monter({ ville: 'yaounde', quartier: 'melen' });
    const libelles = [...el.querySelectorAll('label')].map((l) => propre(l.textContent));
    expect(libelles.indexOf('Ville')).toBeGreaterThanOrEqual(0);
    expect(libelles.indexOf('Ville')).toBeLessThan(libelles.indexOf('Quartier'));
    expect(champ('Ville')?.value).toBe('Yaoundé');
    expect(champ('Quartier')?.value).toBe('Melen');
    expect(options('Ville').map((o) => propre(o.textContent))).toEqual(['Douala', 'Garoua', 'Yaoundé']);
    await prendre('Ville', 'Garoua');
    expect(valeurs()).toEqual({ ville: 'garoua', quartier: null, quartier_propose: '' });
  });

  it('à Douala, choisir un autre quartier de la ville', async () => {
    await monter({ ville: 'douala' });
    expect(options('Quartier').map((o) => propre(o.textContent))).toEqual(['Akwa', 'Bonamoussadi', "Mon quartier n'est pas dans la liste"]);
    await prendre('Quartier', 'Akwa');
    expect(valeurs()).toEqual({ ville: 'douala', quartier: 'akwa', quartier_propose: null });
  });

  it('« Mon quartier n’est pas dans la liste » : le champ « Nom du quartier », son aide et le focus ; « Choisir dans la liste » revient', async () => {
    await monter({ ville: 'douala', quartier: 'akwa' });
    await prendre('Quartier', "Mon quartier n'est pas dans la liste");
    expect(valeurs()).toEqual({ ville: 'douala', quartier: null, quartier_propose: '' });
    const nom = champ('Nom du quartier');
    expect(nom).not.toBeNull();
    expect(document.activeElement).toBe(nom);
    const aide = nom!.getAttribute('aria-describedby')?.split(' ').map((id) => propre(el.querySelector(`[id="${id}"]`)?.textContent));
    expect(aide).toContain("L'équipe l'ajoutera à la liste après vérification.");
    expect(champ('Quartier')).toBeNull();

    const retour = [...el.querySelectorAll('button')].find((b) => propre(b.textContent) === 'Choisir dans la liste')!;
    retour.click();
    await stable();
    expect(valeurs()).toEqual({ ville: 'douala', quartier: null, quartier_propose: null });
    expect(champ('Nom du quartier')).toBeNull();
    expect(document.activeElement).toBe(champ('Quartier'));
  });

  it('à Garoua (liste vide) : « Nom du quartier » d’emblée, sans liste ni lien', async () => {
    await monter({ ville: 'garoua' });
    expect(champ('Nom du quartier')).not.toBeNull();
    expect(champ('Quartier')).toBeNull();
    expect([...el.querySelectorAll('button')].some((b) => propre(b.textContent) === 'Choisir dans la liste')).toBe(false);
    expect(valeurs()).toEqual({ ville: 'garoua', quartier: null, quartier_propose: '' });
    await taper('Nom du quartier', 'Poumpoumré');
    expect(valeurs()).toEqual({ ville: 'garoua', quartier: null, quartier_propose: 'Poumpoumré' });
  });

  it('à Douala, un nom tapé qui est dans la liste (autre écriture) : choisi en quittant le champ, et annoncé', async () => {
    await monter({ ville: 'douala', quartier: null, quartier_propose: '' });
    await taper('Nom du quartier', 'bonamousadi', false);
    expect(valeurs().quartier_propose).toBe('bonamousadi');
    expect(annonce()).toBe('');
    champ('Nom du quartier')!.dispatchEvent(new Event('blur'));
    await stable();
    expect(valeurs()).toEqual({ ville: 'douala', quartier: 'bonamoussadi', quartier_propose: null });
    expect(annonce()).toBe('Bonamoussadi est dans la liste.');
    expect(champ('Quartier')?.value).toBe('Bonamoussadi');
  });

  it('à Douala, un nom hors de la liste reste tapé, sans annonce', async () => {
    await monter({ ville: 'douala', quartier: null, quartier_propose: '' });
    await taper('Nom du quartier', 'Poumpoumré');
    expect(valeurs()).toEqual({ ville: 'douala', quartier: null, quartier_propose: 'Poumpoumré' });
    expect(annonce()).toBe('');
  });

  it('villeFixe : la ville en texte, sans champ « Ville »', async () => {
    await monter({ ville: 'douala', quartier: 'akwa' }, true);
    expect(champ('Ville')).toBeNull();
    expect(propre(el.querySelector('.ville-fixe')?.textContent)).toBe('Ville Douala');
    expect(champ('Quartier')?.value).toBe('Akwa');
  });
});
