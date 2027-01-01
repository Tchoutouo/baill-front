import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { annonceEquipe, propre, tic, unePage } from '../../../testing/equipe';
import { referentielFactice } from '../../../testing/referentiel';
import { EquipeApi } from '../../api/equipe.api';
import { AnnonceEquipe, Page } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { Relecture } from './relecture';

describe('Relecture', () => {
  let relecture: Mock<(page: number) => Observable<Page<AnnonceEquipe>>>;
  let fixture: ComponentFixture<Relecture>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T10:00:00+01:00'));
  });
  afterEach(() => vi.useRealTimers());

  async function ouvrir(page?: string): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { relecture } },
        { provide: ReferentielService, useValue: referentielFactice() },
      ],
    });
    fixture = TestBed.createComponent(Relecture);
    if (page) {
      fixture.componentRef.setInput('page', page);
    }
    await tic();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('un quartier tapé par le bailleur : l’étiquette « Quartier proposé », un lien vers la file des quartiers', async () => {
    relecture = vi.fn(() =>
      of(unePage([annonceEquipe({ ville: 'douala', quartier: null, quartier_propose: 'Poumpoumré', quartier_status: 'propose' }), annonceEquipe({ reference: 'BN-5000' })])),
    );
    const el = await ouvrir();
    const etiquettes = [...el.querySelectorAll<HTMLAnchorElement>('a.quartier-propose')];
    expect(etiquettes.map((a) => propre(a.textContent))).toEqual(['Quartier proposé : Poumpoumré']);
    expect(etiquettes[0].getAttribute('href')).toBe('/equipe/quartiers');
    // Hors de la carte de l'annonce : pas de lien dans un lien.
    expect(etiquettes[0].closest('a.annonce')).toBeNull();
  });

  it("les annonces à relire, dans l'ordre de l'API, avec un lien vers chacune", async () => {
    relecture = vi.fn(() =>
      of(
        unePage([
          annonceEquipe(),
          annonceEquipe({
            reference: 'BN-5000',
            title: 'Studio à Bastos',
            quartier: 'bastos',
            status: 'en_ligne',
            pending: { fields: ['price_month'], since: '2026-12-25T08:00:00+01:00' },
          }),
        ]),
      ),
    );
    const el = await ouvrir();
    expect(relecture).toHaveBeenCalledWith(1);
    const lignes = [...el.querySelectorAll<HTMLAnchorElement>('a.annonce')];
    expect(lignes.map((a) => a.getAttribute('href'))).toEqual(['/equipe/annonces/BN-4821', '/equipe/annonces/BN-5000']);
    expect(propre(lignes[0].textContent)).toBe('Chambre moderne BN-4821, Melen, Yaoundé Envoyée la semaine dernière par Brice Talla');
    // Des modifications : l'étiquette, et la date de la proposition.
    expect(propre(lignes[1].textContent)).toBe('Studio à Bastos Modifications BN-5000, Bastos, Yaoundé Envoyée hier par Brice Talla');
  });

  it('rien à relire', async () => {
    relecture = vi.fn(() => of(unePage([])));
    const el = await ouvrir();
    expect(propre(el.textContent)).toContain('Aucune annonce à relire.');
  });

  it("la page de l'adresse ; une page bricolée vaut la première", async () => {
    relecture = vi.fn(() => of(unePage([annonceEquipe()], { current_page: 2, last_page: 3 })));
    await ouvrir('2');
    expect(relecture).toHaveBeenLastCalledWith(2);
    TestBed.resetTestingModule();
    await ouvrir('abc');
    expect(relecture).toHaveBeenLastCalledWith(1);
  });
});
