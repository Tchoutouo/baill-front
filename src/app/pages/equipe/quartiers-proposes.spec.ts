import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { brice } from '../../../testing/code-sms';
import { bouton, champ, dialogue, propre, taper, tic } from '../../../testing/equipe';
import { EquipeApi } from '../../api/equipe.api';
import { Quartier, QuartierPropose } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { ComptesEquipe } from './comptes-equipe';
import { QuartiersProposes } from './quartiers-proposes';

const quartier = (slug: string, name: string): Quartier => ({ slug, name, aliases: [], map: null, parent: null, neighbors: [], stats: null });
const DOUALA = [quartier('akwa', 'Akwa'), quartier('bonapriso', 'Bonapriso')];

const bonaprisso: QuartierPropose = { id: 8, name: 'Bonaprisso', ville: { slug: 'douala', name: 'Douala' }, listings: 2, since: '2026-12-28T10:00:00+01:00' };
const poumpoumre: QuartierPropose = { id: 7, name: 'Poumpoumré', ville: { slug: 'garoua', name: 'Garoua' }, listings: 1, since: '2026-12-30T10:00:00+01:00' };

function refus422(champ: string, message: string): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: 422, error: { code: 'quartier_existant', message, errors: { [champ]: [message] } } }));
}

describe('QuartiersProposes', () => {
  let fixture: ComponentFixture<QuartiersProposes>;
  let el: HTMLElement;
  let quartiersProposes: Mock<() => Observable<{ data: QuartierPropose[] }>>;
  let validerQuartier: Mock<(id: number, name: string) => Observable<void>>;
  let rattacherQuartier: Mock<(id: number, quartier: string) => Observable<void>>;
  let refuserQuartier: Mock<(id: number) => Observable<void>>;
  let recharger: Mock<() => void>;

  beforeEach(() => {
    quartiersProposes = vi.fn(() => of({ data: [bonaprisso, poumpoumre] }));
    validerQuartier = vi.fn(() => of(undefined));
    rattacherQuartier = vi.fn(() => of(undefined));
    refuserQuartier = vi.fn(() => of(undefined));
    recharger = vi.fn();
  });

  async function ouvrir(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { quartiersProposes, validerQuartier, rattacherQuartier, refuserQuartier } },
        { provide: ReferentielService, useValue: { quartiersDe: (ville: string) => signal(ville === 'douala' ? DOUALA : []) } },
        { provide: ComptesEquipe, useValue: { quartiersProposes: signal(2), recharger } },
        { provide: SessionService, useValue: { utilisateur: signal({ ...brice, role: 'admin' }), expiree: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(QuartiersProposes);
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));
  const ligne = (nom: string) => [...el.querySelectorAll<HTMLElement>('.proposition')].find((l) => l.querySelector('b')?.textContent?.trim() === nom);
  const groupes = () =>
    [...el.querySelectorAll<HTMLElement>('section.ville')].map((g) => ({
      ville: propre(g.querySelector('h2')?.textContent),
      noms: [...g.querySelectorAll('.proposition b')].map((b) => propre(b.textContent)),
    }));

  it('les propositions groupées par ville, avec le nombre d’annonces et la date', async () => {
    await ouvrir();
    expect(groupes()).toEqual([
      { ville: 'Douala', noms: ['Bonaprisso'] },
      { ville: 'Garoua', noms: ['Poumpoumré'] },
    ]);
    expect(propre(ligne('Bonaprisso')?.textContent)).toContain('2 annonces');
    expect(propre(ligne('Poumpoumré')?.textContent)).toContain('1 annonce');
    expect(propre(ligne('Poumpoumré')?.textContent)).toContain('Depuis le 30 décembre 2026');
  });

  it('« Valider » ouvre le nom prérempli ; « Valider » le confirme, retire la ligne et recharge le compte du menu', async () => {
    await ouvrir();
    bouton(ligne('Poumpoumré')!, 'Valider').click();
    await stable();
    const nom = champ(ligne('Poumpoumré')!, 'Nom du quartier');
    expect(nom.value).toBe('Poumpoumré');
    taper(nom, '  Poumpoumré   Nord ');
    await stable();
    bouton(ligne('Poumpoumré')!, 'Valider').click();
    await stable();
    expect(validerQuartier).toHaveBeenCalledExactlyOnceWith(7, 'Poumpoumré Nord');
    expect(ligne('Poumpoumré')).toBeUndefined();
    expect(groupes()).toEqual([{ ville: 'Douala', noms: ['Bonaprisso'] }]);
    expect(messages()).toContain('Poumpoumré Nord est ajouté à la liste de Garoua.');
    expect(recharger).toHaveBeenCalledTimes(1);
  });

  it('un nom trop court ne part pas', async () => {
    await ouvrir();
    bouton(ligne('Poumpoumré')!, 'Valider').click();
    await stable();
    taper(champ(ligne('Poumpoumré')!, 'Nom du quartier'), 'P');
    await stable();
    bouton(ligne('Poumpoumré')!, 'Valider').click();
    await stable();
    expect(validerQuartier).not.toHaveBeenCalled();
    expect(propre(ligne('Poumpoumré')?.textContent)).toContain('Le nom du quartier doit faire de 2 à 60 caractères.');
  });

  it('une 422 du back s’affiche sous le champ, relié à lui', async () => {
    validerQuartier = vi.fn(refus422('name', 'Ce quartier est déjà dans la liste : rattachez-le.'));
    await ouvrir();
    bouton(ligne('Bonaprisso')!, 'Valider').click();
    await stable();
    bouton(ligne('Bonaprisso')!, 'Valider').click();
    await stable();
    const nom = champ(ligne('Bonaprisso')!, 'Nom du quartier');
    const ids = nom.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids.map((id) => propre(el.querySelector(`[id="${id}"]`)?.textContent))).toContain('Ce quartier est déjà dans la liste : rattachez-le.');
    expect(nom.getAttribute('aria-invalid')).toBe('true');
    expect(ligne('Bonaprisso')).toBeDefined();
    expect(recharger).not.toHaveBeenCalled();
  });

  it('« Rattacher à… » ouvre la liste de la ville ; « Rattacher » envoie le quartier choisi', async () => {
    await ouvrir();
    bouton(ligne('Bonaprisso')!, 'Rattacher à…').click();
    await stable();
    const options = [...ligne('Bonaprisso')!.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map((o) => propre(o.textContent))).toEqual(['Akwa', 'Bonapriso']);
    options[1].click();
    await stable();
    bouton(ligne('Bonaprisso')!, 'Rattacher').click();
    await stable();
    expect(rattacherQuartier).toHaveBeenCalledExactlyOnceWith(8, 'bonapriso');
    expect(ligne('Bonaprisso')).toBeUndefined();
    expect(messages()).toContain('Bonaprisso est rattaché à Bonapriso.');
    expect(recharger).toHaveBeenCalledTimes(1);
  });

  it('« Rattacher » sans quartier choisi : on le demande, sans appel', async () => {
    await ouvrir();
    bouton(ligne('Bonaprisso')!, 'Rattacher à…').click();
    await stable();
    bouton(ligne('Bonaprisso')!, 'Rattacher').click();
    await stable();
    expect(rattacherQuartier).not.toHaveBeenCalled();
    expect(propre(ligne('Bonaprisso')?.textContent)).toContain('Choisissez un quartier de la liste.');
  });

  it('« Refuser » demande d’abord ; la confirmation refuse et retire la ligne', async () => {
    await ouvrir();
    bouton(ligne('Poumpoumré')!, 'Refuser').click();
    await stable();
    const d = dialogue(el);
    expect(propre(d.textContent)).toContain('Refuser ce quartier ? Ses annonces garderont ce nom.');
    bouton(d, 'Refuser').click();
    await stable();
    expect(refuserQuartier).toHaveBeenCalledExactlyOnceWith(7);
    expect(ligne('Poumpoumré')).toBeUndefined();
    expect(messages()).toContain('Poumpoumré est refusé.');
    expect(recharger).toHaveBeenCalledTimes(1);
  });

  it('déjà traité par un autre membre (409) : la ligne part, on le dit', async () => {
    refuserQuartier = vi.fn(() => throwError(() => new HttpErrorResponse({ status: 409, error: { code: 'quartier_deja_traite', message: 'Déjà traité.' } })));
    await ouvrir();
    bouton(ligne('Poumpoumré')!, 'Refuser').click();
    await stable();
    bouton(dialogue(el), 'Refuser').click();
    await stable();
    expect(ligne('Poumpoumré')).toBeUndefined();
    expect(messages()).toContain('Ce quartier a déjà été traité.');
    expect(recharger).toHaveBeenCalledTimes(1);
  });

  it('sans proposition : « Aucun quartier proposé. »', async () => {
    quartiersProposes = vi.fn(() => of({ data: [] }));
    await ouvrir();
    expect(propre(el.querySelector('.page')?.textContent)).toContain('Aucun quartier proposé.');
    expect(el.querySelectorAll('section.ville')).toHaveLength(0);
  });
});
