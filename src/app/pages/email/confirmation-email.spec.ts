import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { brice } from '../../../testing/code-sms';
import { AuthApi } from '../../api/auth.api';
import { User } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { ConfirmationEmail } from './confirmation-email';

const tic = () => new Promise((r) => setTimeout(r));
const brigitte: User = { ...brice, email: 'brice@exemple.cm', email_verified: false };
const LIEN = { id: '7', hash: 'abc', expires: '1767000000', signature: 'f0e1' };

function refusApi(statut: number, code: string | null): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: statut, error: statut === 0 ? null : { code, message: 'Refusé' } }));
}

describe('ConfirmationEmail', () => {
  let fixture: ComponentFixture<ConfirmationEmail>;
  let el: HTMLElement;
  let confirmerEmail: Mock<(id: string, hash: string, expires: string, signature: string) => Observable<{ email_verified: boolean }>>;
  let connecte: Mock<(u: User) => void>;

  beforeEach(() => {
    confirmerEmail = vi.fn(() => of({ email_verified: true }));
    connecte = vi.fn();
  });

  async function ouvrir(session: User | null = null, lien: Partial<typeof LIEN> = LIEN): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: AuthApi, useValue: { confirmerEmail } },
        { provide: SessionService, useValue: { utilisateur: signal(session), verifierSession: vi.fn(async () => session), connecte } },
      ],
    });
    fixture = TestBed.createComponent(ConfirmationEmail);
    for (const [nom, valeur] of Object.entries(lien)) {
      fixture.componentRef.setInput(nom, valeur);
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
  const texte = (s: string) => propre(el.querySelector(s)?.textContent);
  const lien = (nom: string) => [...el.querySelectorAll('a')].find((a) => propre(a.textContent) === nom);
  function bouton(nom: string): HTMLButtonElement {
    const b = [...el.querySelectorAll('button')].find((x) => propre(x.textContent) === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    return b;
  }

  it("au chargement : un seul appel, avec les valeurs du lien telles quelles ; la page n'est pas indexée", async () => {
    await ouvrir();
    expect(confirmerEmail).toHaveBeenCalledTimes(1);
    expect(confirmerEmail).toHaveBeenCalledWith('7', 'abc', '1767000000', 'f0e1');
    expect(TestBed.inject(Title).getTitle()).toBe("Confirmation de l'email | BailleurNet");
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex,follow');
  });

  it("pendant l'appel : « Confirmation de votre email… »", async () => {
    confirmerEmail.mockReturnValue(new Subject<{ email_verified: boolean }>());
    await ouvrir();
    expect(texte('h1')).toBe('Confirmation de votre email…');
  });

  it('réussite, connecté sur ce compte : la session à jour, et « Aller à mon compte »', async () => {
    await ouvrir(brigitte);
    expect(texte('h1')).toBe('Votre email est confirmé.');
    expect(connecte).toHaveBeenCalledWith({ ...brigitte, email_verified: true });
    expect(lien('Aller à mon compte')?.getAttribute('href')).toBe('/compte');
  });

  it("réussite sans session : « Retour à l'accueil », et aucune session prétendue", async () => {
    await ouvrir(null);
    expect(texte('h1')).toBe('Votre email est confirmé.');
    expect(connecte).not.toHaveBeenCalled();
    expect(lien("Retour à l'accueil")?.getAttribute('href')).toBe('/');
    expect(lien('Aller à mon compte')).toBeUndefined();
  });

  it("réussite, connecté sur un autre compte : la session n'est pas touchée", async () => {
    await ouvrir({ ...brigitte, id: 8 });
    expect(texte('h1')).toBe('Votre email est confirmé.');
    expect(connecte).not.toHaveBeenCalled();
    expect(lien("Retour à l'accueil")?.getAttribute('href')).toBe('/');
  });

  it.each([
    [403, null],
    [422, 'lien_invalide'],
  ])('%s %s : le lien ne vaut plus, « Mon compte »', async (statut, code) => {
    confirmerEmail.mockImplementation(refusApi(statut, code));
    await ouvrir(brigitte);
    expect(texte('h1')).toBe("Ce lien a expiré ou n'est plus valable. Demandez-en un nouveau depuis votre compte.");
    expect(lien('Mon compte')?.getAttribute('href')).toBe('/compte');
    expect(connecte).not.toHaveBeenCalled();
  });

  it("lien incomplet (sans expiration ni signature) : le même message, sans appel", async () => {
    await ouvrir(null, { id: '7', hash: 'abc' });
    expect(texte('h1')).toBe("Ce lien a expiré ou n'est plus valable. Demandez-en un nouveau depuis votre compte.");
    expect(confirmerEmail).not.toHaveBeenCalled();
  });

  it("réseau coupé : « La confirmation n'a pas abouti. », et « Réessayer » rappelle l'API", async () => {
    confirmerEmail.mockImplementationOnce(refusApi(0, null)).mockImplementationOnce(() => of({ email_verified: true }));
    await ouvrir(null);
    expect(texte('h1')).toBe("La confirmation n'a pas abouti.");
    bouton('Réessayer').click();
    await stable();
    expect(confirmerEmail).toHaveBeenCalledTimes(2);
    expect(confirmerEmail).toHaveBeenLastCalledWith('7', 'abc', '1767000000', 'f0e1');
    expect(texte('h1')).toBe('Votre email est confirmé.');
  });
});
