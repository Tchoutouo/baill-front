import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ConfirmationApi } from '../../api/confirmation.api';
import { LienConfirmation, RaisonMasquage, StatutAnnonce } from '../../api/modeles';
import { Confirmation } from './confirmation';

const tic = () => new Promise((r) => setTimeout(r));

function lien(status: StatutAnnonce, hidden_reason: RaisonMasquage | null = null): LienConfirmation {
  return { reference: 'BN-4821', title: 'Chambre moderne', type: 'chambre', quartier: { slug: 'melen', name: 'Melen' }, status, hidden_reason };
}

function refusApi(statut: number, code: string): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: statut, error: statut === 0 ? null : { code, message: `Réponse ${code}` } }));
}

describe('Confirmation', () => {
  let fixture: ComponentFixture<Confirmation>;
  let el: HTMLElement;
  let lire: Mock<(token: string) => Observable<LienConfirmation>>;
  let repondre: Mock<(token: string, reponse: 'libre' | 'louee') => Observable<LienConfirmation>>;

  beforeEach(() => {
    sessionStorage.clear();
    lire = vi.fn(() => of(lien('en_ligne')));
    repondre = vi.fn((_token, reponse) => of(lien(reponse === 'libre' ? 'en_ligne' : 'louee')));
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  async function ouvrir(token = 'Essai123'): Promise<void> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'fr' }, { provide: ConfirmationApi, useValue: { lire, repondre } }],
    });
    fixture = TestBed.createComponent(Confirmation);
    fixture.componentRef.setInput('token', token);
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const page = () => propre(el.textContent);
  function bouton(nom: string): HTMLButtonElement {
    const b = [...el.querySelectorAll('button')].find((x) => propre(x.textContent) === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    return b;
  }
  async function cliquer(nom: string): Promise<void> {
    bouton(nom).click();
    await stable();
  }
  const lienMesAnnonces = () => [...el.querySelectorAll('a')].find((a) => propre(a.textContent) === 'Mes annonces');

  it('confirme une seule fois par session', async () => {
    await ouvrir();
    expect(repondre).toHaveBeenCalledExactlyOnceWith('Essai123', 'libre');
    expect(lire).not.toHaveBeenCalled();
    expect(propre(el.querySelector('h1')?.textContent)).toBe('Merci ! Votre annonce « Chambre moderne » à Melen reste en ligne.');
    // Les espaces insécables du français : avant « ! » et à l'intérieur des guillemets.
    expect(el.querySelector('h1')?.textContent).toContain('Merci\u00a0! Votre annonce «\u00a0Chambre moderne\u00a0»');
    expect(page()).toContain("Elle n'est plus libre ?");
    expect(bouton("C'est loué")).toBeDefined();
    expect(lienMesAnnonces()?.getAttribute('href')).toBe('/compte/annonces');

    // Rechargée dans le même onglet : on relit, sans confirmer une seconde fois.
    fixture.destroy();
    await ouvrir();
    expect(lire).toHaveBeenCalledExactlyOnceWith('Essai123');
    expect(repondre).toHaveBeenCalledTimes(1);
    expect(page()).toContain('Merci ! Votre annonce « Chambre moderne » à Melen reste en ligne.');
  });

  it("C'est loué", async () => {
    await ouvrir();
    await cliquer("C'est loué");
    expect(repondre).toHaveBeenLastCalledWith('Essai123', 'louee');
    expect(propre(el.querySelector('h1')?.textContent)).toBe("C'est noté : l'annonce « Chambre moderne » est marquée louée. Elle ne s'affiche plus.");
    await cliquer('Elle est de nouveau libre');
    expect(repondre).toHaveBeenLastCalledWith('Essai123', 'libre');
    expect(page()).toContain('Merci ! Votre annonce « Chambre moderne » à Melen reste en ligne.');
    expect(lienMesAnnonces()).toBeDefined();
  });

  it("masquée par l'équipe", async () => {
    repondre.mockImplementation(refusApi(409, 'masquee_par_equipe'));
    await ouvrir();
    expect(page()).toContain('Cette annonce a été masquée par notre équipe. Vous ne pouvez pas la remettre en ligne vous-même.');
    expect(page()).not.toContain('Merci');
    expect(lienMesAnnonces()).toBeDefined();

    repondre.mockImplementation(refusApi(409, 'action_impossible'));
    sessionStorage.clear();
    await ouvrir();
    expect(page()).toContain('Cette annonce ne peut plus être confirmée par ce lien.');
  });

  it('lien expiré ou inconnu', async () => {
    repondre.mockImplementation(refusApi(410, 'lien_expire'));
    await ouvrir();
    expect(page()).toContain('Ce lien a expiré. Connectez-vous pour gérer vos annonces.');
    expect(lienMesAnnonces()).toBeDefined();

    repondre.mockImplementation(refusApi(404, 'lien_inconnu'));
    await ouvrir('Inconnu1');
    expect(page()).toContain("Ce lien n'est pas valable.");
  });

  it('sans réseau : rien de gardé, et Réessayer renvoie la réponse', async () => {
    repondre.mockImplementationOnce(refusApi(0, 'reseau'));
    await ouvrir();
    expect(page()).toContain("La réponse n'a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.");
    expect(sessionStorage.getItem('bn.confirme')).toBeNull();
    await cliquer('Réessayer');
    expect(repondre).toHaveBeenCalledTimes(2);
    expect(repondre).toHaveBeenLastCalledWith('Essai123', 'libre');
    expect(page()).toContain('Merci ! Votre annonce « Chambre moderne » à Melen reste en ligne.');
    expect(JSON.parse(sessionStorage.getItem('bn.confirme') ?? '[]')).toEqual(['Essai123']);
  });

  it("relue alors qu'elle a été masquée par l'équipe entre-temps : son message, pas de bouton", async () => {
    sessionStorage.setItem('bn.confirme', JSON.stringify(['Essai123']));
    lire.mockReturnValue(of(lien('masquee', 'equipe')));
    await ouvrir();
    expect(page()).toContain('Cette annonce a été masquée par notre équipe. Vous ne pouvez pas la remettre en ligne vous-même.');
    expect([...el.querySelectorAll('button')]).toEqual([]);
  });
});
