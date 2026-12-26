import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import type { Mock, MockInstance } from 'vitest';
import { brice } from '../../../testing/code-sms';
import { AuthApi } from '../../api/auth.api';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { NouveauMotDePasse } from './nouveau-mot-de-passe';

const tic = () => new Promise((r) => setTimeout(r));
const awa: User = { ...brice, id: 9, phone: null, email: 'awa@exemple.cm', email_verified: true, confirmed_phones: [], first_name: 'Awa' };

function refusApi(statut: number, corps: Record<string, unknown>): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: statut, error: statut === 0 ? null : { message: 'Refusé', ...corps } }));
}

describe('NouveauMotDePasse', () => {
  let fixture: ComponentFixture<NouveauMotDePasse>;
  let el: HTMLElement;
  let nouveauMotDePasse: Mock<(corps: { identifiant: string; password: string; token?: string; code?: string }) => Observable<{ user: User }>>;
  let connecte: Mock<(u: User) => void>;
  let verifierSession: Mock<() => Promise<User | null>>;
  let navigateByUrl: MockInstance<Router['navigateByUrl']>;

  beforeEach(() => {
    nouveauMotDePasse = vi.fn(() => of({ user: awa }));
    connecte = vi.fn();
    verifierSession = vi.fn(async () => null);
  });

  async function ouvrir(entrees: { token?: string; email?: string } = { token: 'jeton', email: 'awa@exemple.cm' }): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: AuthApi, useValue: { nouveauMotDePasse } },
        { provide: SessionService, useValue: { utilisateur: signal(null), connecte, verifierSession } },
        { provide: AIDE_WHATSAPP, useValue: '+237 6 99 00 00 00' },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(NouveauMotDePasse);
    if (entrees.token !== undefined) {
      fixture.componentRef.setInput('token', entrees.token);
    }
    if (entrees.email !== undefined) {
      fixture.componentRef.setInput('email', entrees.email);
    }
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
  const texte = (s: string) => propre(el.querySelector(s)?.textContent);
  const messages = () => TestBed.inject(MessagesService).messages().map(({ texte, type }) => ({ texte, type }));
  function champ(nom: string): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
    const c = label?.control;
    if (!c) {
      throw new Error(`Pas de champ « ${nom} »`);
    }
    return c as HTMLInputElement;
  }
  function bouton(nom: string): HTMLButtonElement {
    const b = [...el.querySelectorAll('button')].find((x) => propre(x.textContent) === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    return b;
  }
  async function saisir(nom: string, valeur: string): Promise<void> {
    const c = champ(nom);
    c.value = valeur;
    c.dispatchEvent(new Event('input'));
    await stable();
  }
  async function cliquer(nom: string): Promise<void> {
    bouton(nom).click();
    await stable();
  }

  it("le titre, pour quel email, le champ et le bouton ; la page n'est pas indexée", async () => {
    await ouvrir();
    expect(texte('h1')).toBe('Choisissez un nouveau mot de passe');
    expect(page()).toContain('Pour awa@exemple.cm');
    const c = champ('Nouveau mot de passe');
    expect(c.type).toBe('password');
    expect(c.getAttribute('autocomplete')).toBe('new-password');
    expect(page()).toContain('8 caractères au moins.');
    const voir = bouton('Afficher le mot de passe');
    voir.click();
    await stable();
    expect(c.type).toBe('text');
    expect(voir.getAttribute('aria-pressed')).toBe('true');
    expect(bouton('Enregistrer et me connecter').type).toBe('submit');
    expect(TestBed.inject(Title).getTitle()).toBe('Nouveau mot de passe | BailleurNet');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex,follow');
  });

  it("envoi : le mot de passe changé, la session ouverte, puis le compte à la place de l'adresse du lien", async () => {
    await ouvrir();
    await saisir('Nouveau mot de passe', 'mot-de-passe-1');
    await cliquer('Enregistrer et me connecter');
    expect(nouveauMotDePasse).toHaveBeenCalledWith({ identifiant: 'awa@exemple.cm', token: 'jeton', password: 'mot-de-passe-1' });
    expect(connecte).toHaveBeenCalledWith(awa);
    expect(messages()).toEqual([{ texte: 'Mot de passe changé.', type: 'info' }]);
    expect(navigateByUrl).toHaveBeenCalledWith('/compte', { replaceUrl: true });
  });

  it('422 lien_invalide : le message, et le lien pour en demander un nouveau', async () => {
    nouveauMotDePasse.mockImplementation(refusApi(422, { code: 'lien_invalide' }));
    await ouvrir();
    await saisir('Nouveau mot de passe', 'mot-de-passe-1');
    await cliquer('Enregistrer et me connecter');
    expect(texte('[role="alert"]')).toContain("Ce lien a expiré ou n'est plus valable.");
    const lien = [...el.querySelectorAll('a')].find((a) => propre(a.textContent) === 'Demander un nouveau lien');
    expect(lien?.getAttribute('href')).toBe('/connexion?mode=oubli');
    expect(connecte).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it.each([
    ['sans jeton', { email: 'awa@exemple.cm' }],
    ['sans email', { token: 'jeton' }],
    ['sans rien', {}],
  ])('%s : le même message, sans formulaire ni appel', async (_cas, entrees) => {
    await ouvrir(entrees);
    expect(page()).toContain("Ce lien a expiré ou n'est plus valable.");
    expect([...el.querySelectorAll('a')].some((a) => a.getAttribute('href') === '/connexion?mode=oubli')).toBe(true);
    expect(el.querySelector('input')).toBeNull();
    expect(nouveauMotDePasse).not.toHaveBeenCalled();
  });

  it('7 caractères : « Au moins 8 caractères. », rien ne part', async () => {
    await ouvrir();
    await saisir('Nouveau mot de passe', 'abcdefg');
    await cliquer('Enregistrer et me connecter');
    expect(page()).toContain('Au moins 8 caractères.');
    expect(champ('Nouveau mot de passe').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(champ('Nouveau mot de passe'));
    expect(nouveauMotDePasse).not.toHaveBeenCalled();
  });

  it('vide : « Choisissez un mot de passe. », rien ne part', async () => {
    await ouvrir();
    await cliquer('Enregistrer et me connecter');
    expect(page()).toContain('Choisissez un mot de passe.');
    expect(nouveauMotDePasse).not.toHaveBeenCalled();
  });

  it('sans session : la page marche sans la demander', async () => {
    await ouvrir();
    await saisir('Nouveau mot de passe', 'mot-de-passe-1');
    await cliquer('Enregistrer et me connecter');
    expect(verifierSession).not.toHaveBeenCalled();
    expect(nouveauMotDePasse).toHaveBeenCalledTimes(1);
  });

  it('refus du serveur sur le mot de passe : sous le champ, effacé dès que le mot de passe change', async () => {
    nouveauMotDePasse.mockImplementationOnce(refusApi(422, { errors: { password: ['Ce mot de passe est trop courant.'] } }));
    await ouvrir();
    await saisir('Nouveau mot de passe', 'motdepasse');
    await cliquer('Enregistrer et me connecter');
    expect(page()).toContain('Ce mot de passe est trop courant.');
    await saisir('Nouveau mot de passe', 'mot-de-passe-1');
    expect(page()).not.toContain('Ce mot de passe est trop courant.');
  });

  it("compte bloqué : le message, avec le lien d'aide", async () => {
    nouveauMotDePasse.mockImplementation(refusApi(403, { code: 'compte_bloque' }));
    await ouvrir();
    await saisir('Nouveau mot de passe', 'mot-de-passe-1');
    await cliquer('Enregistrer et me connecter');
    expect(texte('[role="alert"]')).toBe("Ce compte est bloqué. Pour en savoir plus, écrivez à l'aide.");
    expect(el.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('https://wa.me/237699000000');
  });

  it('réseau coupé : le message, le mot de passe gardé pour réessayer', async () => {
    nouveauMotDePasse.mockImplementationOnce(refusApi(0, {})).mockImplementationOnce(() => of({ user: awa }));
    await ouvrir();
    await saisir('Nouveau mot de passe', 'mot-de-passe-1');
    await cliquer('Enregistrer et me connecter');
    expect(texte('[role="alert"]')).toBe('Connexion impossible pour le moment. Vérifiez votre réseau et réessayez.');
    expect(champ('Nouveau mot de passe').value).toBe('mot-de-passe-1');
    await cliquer('Enregistrer et me connecter');
    expect(nouveauMotDePasse).toHaveBeenCalledTimes(2);
    expect(navigateByUrl).toHaveBeenCalledWith('/compte', { replaceUrl: true });
  });
});
