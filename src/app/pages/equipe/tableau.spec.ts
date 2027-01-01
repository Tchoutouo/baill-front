import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { bouton, propre, refusApi, tic } from '../../../testing/equipe';
import { EquipeApi } from '../../api/equipe.api';
import { Tableau } from '../../api/modeles';
import { TableauEquipe } from './tableau';

describe('TableauEquipe', () => {
  let tableau: Mock<() => Observable<Tableau>>;

  async function ouvrir(): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'fr' }, { provide: EquipeApi, useValue: { tableau } }],
    });
    const fixture = TestBed.createComponent(TableauEquipe);
    await tic();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('cinq chiffres, avec des liens vers la relecture, les signalements et les quartiers proposés', async () => {
    tableau = vi.fn(() => of({ en_ligne: 120, en_attente: 4, signalements_ouverts: 2, contacts_semaine: 37, quartiers_proposes: 3 }));
    const el = await ouvrir();
    expect([...el.querySelectorAll('.chiffre')].map((c) => propre(c.textContent))).toEqual([
      '120 Annonces en ligne',
      '4 En attente de relecture',
      '2 Signalements ouverts',
      '37 Contacts cette semaine',
      '3 Quartiers proposés',
    ]);
    const lien = (texte: string) => [...el.querySelectorAll('a.chiffre')].find((a) => a.textContent?.includes(texte))?.getAttribute('href');
    expect(lien('En attente de relecture')).toBe('/equipe/relecture');
    expect(lien('Signalements ouverts')).toBe('/equipe/signalements');
    expect(lien('Quartiers proposés')).toBe('/equipe/quartiers');
    expect(lien('Annonces en ligne')).toBeUndefined();
  });

  it('API injoignable : un message et « Réessayer »', async () => {
    tableau = vi.fn(refusApi(0, 'reseau'));
    const el = await ouvrir();
    expect(propre(el.querySelector('[role="alert"]')?.textContent)).toContain("Le tableau n'a pas pu se charger.");
    tableau.mockImplementation(() => of({ en_ligne: 1, en_attente: 0, signalements_ouverts: 0, contacts_semaine: 0, quartiers_proposes: 0 }));
    bouton(el, 'Réessayer').click();
    await tic();
    expect(tableau).toHaveBeenCalledTimes(2);
  });
});
