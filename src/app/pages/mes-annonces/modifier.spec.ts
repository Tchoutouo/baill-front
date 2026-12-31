import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import type { Mock, MockInstance } from 'vitest';
import { annonceBailleur } from '../../../testing/annonces';
import { brice, CodeSmsFactice } from '../../../testing/code-sms';
import { FormulaireConnexionFactice } from '../../../testing/connexion';
import { element, filePhotos } from '../../../testing/file-photos';
import { referentielFactice } from '../../../testing/referentiel';
import { ActionBailleur, BailleurApi } from '../../api/bailleur.api';
import { AnnonceBailleur, ChampsAnnonce, Photo, User } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { CodeSms } from '../../ui/code-sms/code-sms';
import { FeuilleNumero } from '../../ui/code-sms/feuille-numero';
import { FeuilleConnexion } from '../../ui/connexion/feuille-connexion';
import { FormulaireConnexion } from '../../ui/connexion/formulaire-connexion';
import { FilePhotos } from '../publier/file-photos';
import { ModifierAnnonce } from './modifier';

const tic = () => new Promise((r) => setTimeout(r));

function refusApi(statut: number, corps: Record<string, unknown>): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: statut, error: { message: 'Refusé', ...corps } }));
}

const annonce = annonceBailleur();

describe('ModifierAnnonce', () => {
  let fixture: ComponentFixture<ModifierAnnonce>;
  let el: HTMLElement;
  let photos: ReturnType<typeof filePhotos>;
  let utilisateur: WritableSignal<User | null>;
  let lire: Mock<(ref: string) => Observable<AnnonceBailleur>>;
  let modifier: Mock<(ref: string, champs: Partial<ChampsAnnonce>) => Observable<AnnonceBailleur>>;
  let action: Mock<(ref: string, a: ActionBailleur) => Observable<AnnonceBailleur>>;
  let expiree: Mock<() => void>;
  let navigate: MockInstance<Router['navigate']>;

  beforeEach(() => {
    photos = filePhotos();
    photos.restaurer.mockImplementation((liste: Photo[]) => photos.elements.set(liste.map((p) => element(p.token))));
    utilisateur = signal<User | null>(brice);
    lire = vi.fn(() => of(annonce));
    modifier = vi.fn(() => of(annonce));
    action = vi.fn(() => of({ ...annonce, status: 'en_attente' as const }));
    expiree = vi.fn(() => utilisateur.set(null));
  });

  async function creerPage(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: BailleurApi, useValue: { lire, modifier, action } },
        {
          provide: SessionService,
          useValue: { utilisateur, expiree, connecte: (u: User) => utilisateur.set(u), verifierSession: vi.fn(async () => utilisateur()) },
        },
        { provide: ReferentielService, useValue: referentielFactice() },
      ],
    });
    // La file de photos est fournie par la page elle-même : overrideProvider ne l'atteint pas.
    TestBed.overrideComponent(ModifierAnnonce, {
      remove: { providers: [FilePhotos] },
      add: { providers: [{ provide: FilePhotos, useValue: photos }] },
    });
    TestBed.overrideComponent(FeuilleConnexion, { remove: { imports: [FormulaireConnexion] }, add: { imports: [FormulaireConnexionFactice] } });
    TestBed.overrideComponent(FeuilleNumero, { remove: { imports: [CodeSms] }, add: { imports: [CodeSmsFactice] } });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(ModifierAnnonce);
    fixture.componentRef.setInput('ref', 'BN-4821');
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
  // Les espaces insécables du français deviennent des espaces simples, comme dans propre().
  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));
  const onglets = () => [...el.querySelectorAll('[role="tab"]')].map((o) => propre(o.textContent));
  const ongletActif = () => propre(el.querySelector('[role="tab"][aria-selected="true"]')?.textContent);
  const alerte = () => propre(el.querySelector('[role="alert"]')?.textContent);

  function champ(nom: string): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
    const c = label?.control;
    if (!c) {
      throw new Error(`Pas de champ « ${nom} »`);
    }
    return c as HTMLInputElement;
  }
  function messageDe(nom: string): string {
    const ids = champ(nom).getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map((id) => propre(el.querySelector(`[id="${id}"]`)?.textContent)).join(' ');
  }
  function bouton(nom: string): HTMLButtonElement {
    const b = [...el.querySelectorAll('button')].find((x) => propre(x.textContent) === nom || propre(x.getAttribute('aria-label')) === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    return b;
  }
  async function cliquer(nom: string): Promise<void> {
    bouton(nom).click();
    await stable();
  }
  async function allerA(onglet: string): Promise<void> {
    const o = [...el.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((x) => propre(x.textContent) === onglet);
    if (!o) {
      throw new Error(`Pas d'onglet « ${onglet} »`);
    }
    o.click();
    await stable();
  }
  async function saisir(nom: string, valeur: string): Promise<void> {
    const c = champ(nom);
    c.value = valeur;
    c.dispatchEvent(new Event('input'));
    c.dispatchEvent(new Event('blur'));
    await stable();
  }
  const enregistrer = () => cliquer('Enregistrer les modifications');

  it("n'envoie que les champs modifiés", async () => {
    await creerPage();
    expect(lire).toHaveBeenCalledWith('BN-4821');
    expect(photos.restaurer).toHaveBeenCalledWith(annonce.photos, expect.any(Number));
    expect(propre(el.querySelector('h1')?.textContent)).toBe("Modifier l'annonce");
    expect(onglets()).toEqual(['Le logement', 'Les photos', 'Le prix', 'Les détails', 'Contact']);
    expect(ongletActif()).toBe('Le logement');
    await allerA('Le prix');
    expect(champ('Loyer par mois (FCFA)').value).toBe('25000');
    await saisir('Loyer par mois (FCFA)', '30000');
    await enregistrer();
    expect(modifier).toHaveBeenCalledExactlyOnceWith('BN-4821', { price_month: 30000 });
    expect(action).not.toHaveBeenCalled();
    expect(messages()).toContain('Modifications enregistrées.');
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces']);
  });

  it("la ville d'une annonce envoyée s'affiche en texte : le quartier change dans la même ville", async () => {
    await creerPage();
    expect([...el.querySelectorAll('label')].some((l) => propre(l.textContent) === 'Ville')).toBe(false);
    expect(propre(el.querySelector('.ville-fixe')?.textContent)).toBe('Ville Yaoundé');
    expect(champ('Quartier').value).toBe('Melen');
  });

  it('modifications en relecture', async () => {
    modifier.mockReturnValue(of({ ...annonce, price_month: 30000, pending: { fields: ['price_month'], since: '2026-12-26T10:00:00+01:00' } }));
    await creerPage();
    await allerA('Le prix');
    await saisir('Loyer par mois (FCFA)', '30000');
    await enregistrer();
    expect(messages()).toContain('Modifications envoyées. Elles seront en ligne après relecture ; la version actuelle reste visible.');
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces']);
  });

  it('annonce refusée : modifier, puis renvoyer', async () => {
    const refusee = annonceBailleur({ status: 'refusee', refusal: { code: 'photos', label: 'Photos floues', text: null }, published_at: null });
    lire.mockReturnValue(of(refusee));
    modifier.mockReturnValue(of(refusee));
    await creerPage();
    await allerA('Les détails');
    await saisir('Description', 'Une chambre propre et calme, avec de nouvelles photos prises de jour.');
    await enregistrer();
    expect(modifier).toHaveBeenCalledExactlyOnceWith('BN-4821', {
      description: 'Une chambre propre et calme, avec de nouvelles photos prises de jour.',
    });
    expect(action).toHaveBeenCalledExactlyOnceWith('BN-4821', 'renvoyer');
    expect(modifier.mock.invocationCallOrder[0]).toBeLessThan(action.mock.invocationCallOrder[0]);
    expect(messages()).toContain('Annonce renvoyée en relecture.');
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces']);
  });

  it('session expirée : la connexion, puis les mêmes champs', async () => {
    modifier.mockImplementationOnce(refusApi(401, { code: 'non_connecte' })).mockImplementationOnce(() => of(annonce));
    await creerPage();
    await allerA('Le prix');
    await saisir('Loyer par mois (FCFA)', '30000');
    await enregistrer();
    expect(expiree).toHaveBeenCalled();
    expect(propre(el.querySelector('dialog[open]')?.textContent)).toContain('Connectez-vous');
    expect(fixture.debugElement.query(By.directive(FormulaireConnexionFactice)).componentInstance.identifiant()).toBe('6 77 00 11 22');
    expect(navigate).not.toHaveBeenCalled();
    await cliquer('Connecté');
    expect(modifier).toHaveBeenCalledTimes(2);
    expect(modifier.mock.calls[1]).toEqual(modifier.mock.calls[0]);
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces']);
  });

  it('nouveau numéro WhatsApp pas confirmé : la feuille du numéro avant l\'envoi', async () => {
    await creerPage();
    await allerA('Contact');
    await saisir('Numéro WhatsApp', '6 55 44 33 22');
    await enregistrer();
    expect(propre(el.querySelector('dialog[open] h2')?.textContent)).toBe('Confirmez votre numéro WhatsApp');
    const code = fixture.debugElement.query(By.directive(CodeSmsFactice)).componentInstance as CodeSmsFactice;
    expect(code.telephone()).toBe('+237655443322');
    expect(modifier).not.toHaveBeenCalled();
    await cliquer('Code bon');
    expect(modifier).toHaveBeenCalledTimes(1);
    expect(modifier.mock.calls[0][1]).toMatchObject({ whatsapp_phone: '+237655443322' });
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces']);
  });

  it("nouveau numéro WhatsApp, feuille fermée : rien n'est envoyé, la saisie reste", async () => {
    await creerPage();
    await allerA('Contact');
    await saisir('Numéro WhatsApp', '6 55 44 33 22');
    await enregistrer();
    el.querySelector<HTMLDialogElement>('dialog[open]')?.close();
    await stable();
    expect(modifier).not.toHaveBeenCalled();
    expect(champ('Numéro WhatsApp').value).toBe('6 55 44 33 22');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('numéro inchangé : pas de feuille du numéro, même pas confirmé', async () => {
    // Le numéro de l'annonce (+237 699 12 34 56) n'est pas dans la liste de Brice : il n'est pas renvoyé, rien à confirmer.
    await creerPage();
    await allerA('Le prix');
    await saisir('Loyer par mois (FCFA)', '30000');
    await enregistrer();
    expect(el.querySelector('dialog[open]')).toBeNull();
    expect(modifier).toHaveBeenCalledTimes(1);
    expect(modifier.mock.calls[0][1]).not.toHaveProperty('whatsapp_phone');
  });

  it('nouveau numéro déjà confirmé par le compte : pas de feuille', async () => {
    await creerPage();
    await allerA('Contact');
    await saisir('Numéro WhatsApp', '6 77 00 11 22');
    await enregistrer();
    expect(el.querySelector('dialog[open]')).toBeNull();
    expect(modifier).toHaveBeenCalledTimes(1);
    expect(modifier.mock.calls[0][1]).toMatchObject({ whatsapp_phone: '+237677001122' });
  });

  it('422 numero_non_confirme : la feuille pour le numéro de la réponse, puis le même envoi', async () => {
    const message = "Confirmez ce numéro WhatsApp par SMS avant de l'utiliser.";
    modifier
      .mockImplementationOnce(refusApi(422, { code: 'numero_non_confirme', message, errors: { whatsapp_phone: [message] }, phone: '+237677001122' }))
      .mockImplementationOnce(() => of(annonce));
    await creerPage();
    await allerA('Contact');
    await saisir('Numéro WhatsApp', '6 77 00 11 22');
    await enregistrer();
    expect(modifier).toHaveBeenCalledTimes(1);
    const code = fixture.debugElement.query(By.directive(CodeSmsFactice)).componentInstance as CodeSmsFactice;
    expect(code.telephone()).toBe('+237677001122');
    expect(page()).not.toContain(message);
    await cliquer('Code bon');
    expect(modifier).toHaveBeenCalledTimes(2);
    expect(modifier.mock.calls[1]).toEqual(modifier.mock.calls[0]);
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces']);
  });

  it('rien de changé', async () => {
    await creerPage();
    await enregistrer();
    expect(messages()).toContain('Aucune modification.');
    expect(modifier).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("une annonce d'un autre compte, ou disparue : la page introuvable", async () => {
    lire.mockImplementation(refusApi(404, { code: 'introuvable' }));
    await creerPage();
    expect(page()).toContain("Cette page n'existe pas");
    expect(onglets()).toEqual([]);
  });

  it("formulaire invalide : l'onglet du premier champ en erreur", async () => {
    await creerPage();
    await allerA('Les détails');
    await saisir('Titre', '');
    await allerA('Le logement');
    await enregistrer();
    expect(ongletActif()).toBe('Les détails');
    expect(document.activeElement).toBe(champ('Titre'));
    expect(messageDe('Titre')).toBe('Le titre doit faire entre 5 et 90 caractères.');
    expect(modifier).not.toHaveBeenCalled();
  });

  it('422 sur un champ : son onglet et son message', async () => {
    modifier.mockImplementation(refusApi(422, { code: 'validation', errors: { title: ['Ce titre est refusé.'] } }));
    await creerPage();
    await allerA('Le prix');
    await saisir('Loyer par mois (FCFA)', '30000');
    await enregistrer();
    expect(ongletActif()).toBe('Les détails');
    expect(messageDe('Titre')).toBe('Ce titre est refusé.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('photos réordonnées : la nouvelle liste part', async () => {
    await creerPage();
    photos.elements.set([element('t2'), element('t1')]);
    await enregistrer();
    expect(modifier).toHaveBeenCalledExactlyOnceWith('BN-4821', { photos: ['t2', 't1'] });
  });

  it("photos introuvables : l'onglet des photos", async () => {
    modifier.mockImplementation(refusApi(422, { code: 'photos_introuvables', tokens: ['t2'] }));
    await creerPage();
    photos.elements.set([element('t2'), element('t1')]);
    await enregistrer();
    expect(photos.marquerDisparues).toHaveBeenCalledWith(['t2']);
    expect(ongletActif()).toBe('Les photos');
  });

  it('une photo en échec : rien ne part', async () => {
    await creerPage();
    photos.elements.set([element('t1'), element('t3', 'echec')]);
    await enregistrer();
    expect(alerte()).toContain("Une photo n'a pas pu être envoyée : réessayez-la ou retirez-la.");
    expect(modifier).not.toHaveBeenCalled();
    await cliquer('Revoir les photos');
    expect(ongletActif()).toBe('Les photos');
  });

  it('409 annonce retirée', async () => {
    modifier.mockImplementation(refusApi(409, { code: 'annonce_retiree' }));
    await creerPage();
    await allerA('Le prix');
    await saisir('Loyer par mois (FCFA)', '30000');
    await enregistrer();
    expect(alerte()).toBe('Cette annonce a été retirée : elle ne peut plus être modifiée.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it("contact : pas de case d'accord en modification", async () => {
    await creerPage();
    await allerA('Contact');
    expect(champ('Numéro WhatsApp').value).toBe('6 99 12 34 56');
    expect(el.querySelector('input[type="checkbox"]')).toBeNull();
    expect(page()).not.toContain("J'accepte que ces numéros soient donnés");
  });

  it("clavier : les flèches passent d'un onglet à l'autre", async () => {
    await creerPage();
    const touche = async (key: string) => {
      (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await stable();
    };
    el.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')!.focus();
    await touche('ArrowRight');
    expect(ongletActif()).toBe('Les photos');
    expect(propre(document.activeElement?.textContent)).toBe('Les photos');
    await touche('End');
    expect(ongletActif()).toBe('Contact');
    await touche('ArrowRight');
    expect(ongletActif()).toBe('Le logement');
    await touche('ArrowLeft');
    expect(ongletActif()).toBe('Contact');
    await touche('Home');
    expect(ongletActif()).toBe('Le logement');
    // Un seul onglet dans l'ordre de tabulation : celui qui est ouvert.
    expect([...el.querySelectorAll('[role="tab"]')].map((o) => o.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1', '-1']);
  });
});
