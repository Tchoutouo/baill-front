import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { brice } from '../../../testing/code-sms';
import { AuthApi } from '../../api/auth.api';
import { ErreurApi } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { NumerosApi } from '../../api/numeros.api';
import { SessionService } from '../../commun/session.service';
import { CodeSms } from './code-sms';

/** Laisse Angular rafraîchir la vue après un clic ou une saisie. */
const tic = () => new Promise((r) => setTimeout(r));

type Envoi = { expires_in: number; resend_in: number };
const confirmeAvecNumero: User = { ...brice, confirmed_phones: ['+237677001122', '+237699123456'] };

describe('CodeSms', () => {
  let fixture: ComponentFixture<CodeSms>;
  let el: HTMLElement;
  let demanderCode: ReturnType<typeof vi.fn<(phone: string) => Observable<Envoi>>>;
  let confirmer: ReturnType<typeof vi.fn<(phone: string, code: string) => Observable<{ user: User }>>>;
  let moi: ReturnType<typeof vi.fn<() => Observable<User>>>;
  let connecte: ReturnType<typeof vi.fn<(u: User) => void>>;
  let expiree: ReturnType<typeof vi.fn<() => void>>;
  let emis: User[];
  /** Combien de fois la session était déjà mise à jour au moment où « confirme » est émis. */
  let sessionsAvant: number[];

  beforeEach(() => {
    demanderCode = vi.fn((_phone: string) => of({ expires_in: 600, resend_in: 60 }));
    confirmer = vi.fn((_phone: string, _code: string) => of({ user: confirmeAvecNumero }));
    moi = vi.fn(() => of(confirmeAvecNumero));
    connecte = vi.fn((_u: User) => undefined);
    expiree = vi.fn(() => undefined);
  });
  afterEach(() => vi.useRealTimers());

  async function creer(telephone = '+237677001122'): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: NumerosApi, useValue: { demanderCode, confirmer } },
        { provide: AuthApi, useValue: { moi } },
        { provide: SessionService, useValue: { connecte, expiree } },
      ],
    });
    fixture = TestBed.createComponent(CodeSms);
    fixture.componentRef.setInput('telephone', telephone);
    emis = [];
    sessionsAvant = [];
    fixture.componentInstance.confirme.subscribe((u) => {
      emis.push(u);
      sessionsAvant.push(connecte.mock.calls.length);
    });
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const texte = (s: string) => propre(el.querySelector(s)?.textContent);

  function champ(nom: string): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
    const c = label?.control;
    if (!c) {
      throw new Error(`Pas de champ « ${nom} »`);
    }
    return c as HTMLInputElement;
  }
  function bouton(nom: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll('button')].find((b) => propre(b.textContent) === nom);
  }
  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
  }
  async function saisir(nom: string, valeur: string): Promise<void> {
    const c = champ(nom);
    c.value = valeur;
    c.dispatchEvent(new Event('input'));
    await stable();
  }
  async function cliquer(nom: string): Promise<void> {
    const b = bouton(nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    b.click();
    await stable();
  }
  const auCode = () => cliquer('Recevoir le code');
  const refus = (statut: number, code: string, donnees: Record<string, unknown> = {}, retryAfter: number | null = null) =>
    throwError(() => new ErreurApi(statut, code, 'Refusé.', {}, retryAfter, { code, ...donnees }));

  it("étape envoi : pourquoi, le numéro masqué, et « Recevoir le code » ; rien ne part tout seul", async () => {
    await creer();
    expect(texte('.consigne')).toBe(
      "Pour mettre ce numéro sur votre annonce, confirmez qu'il est à vous : un code part par SMS au 6•• •• •• 22. Une seule fois pour ce numéro.",
    );
    expect(bouton('Recevoir le code')).toBeDefined();
    expect(el.querySelector('input')).toBeNull();
    expect(demanderCode).not.toHaveBeenCalled();
  });

  it('demander le code : le numéro donné, puis le champ du code et le compte à rebours', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    await creer();
    await auCode();
    expect(demanderCode).toHaveBeenCalledWith('+237677001122');
    expect(document.activeElement).toBe(champ('Code à 6 chiffres'));
    const c = champ('Code à 6 chiffres');
    expect(c.getAttribute('inputmode')).toBe('numeric');
    expect(c.getAttribute('autocomplete')).toBe('one-time-code');
    expect(texte('.consigne')).toBe('Entrez le code reçu par SMS au 6•• •• •• 22. Il est valable 10 minutes.');
    expect(texte('.renvoi')).toBe('Renvoyer le code dans 1:00');
    expect(bouton('Renvoyer le code')).toBeUndefined();
    expect(bouton('Changer de numéro')).toBeUndefined();

    vi.advanceTimersByTime(18_000);
    await stable();
    expect(texte('.renvoi')).toBe('Renvoyer le code dans 0:42');

    vi.advanceTimersByTime(42_000);
    await stable();
    expect(texte('.renvoi')).toBe('Renvoyer le code');

    await cliquer('Renvoyer le code');
    expect(demanderCode).toHaveBeenCalledTimes(2);
    expect(demanderCode).toHaveBeenLastCalledWith('+237677001122');
    expect(texte('.renvoi')).toBe('Renvoyer le code dans 1:00');
    expect(document.activeElement).toBe(champ('Code à 6 chiffres'));
  });

  it('un seul envoi à la fois', async () => {
    demanderCode.mockReturnValue(new Subject<Envoi>());
    await creer();
    await cliquer('Recevoir le code');
    await cliquer('Recevoir le code');
    expect(demanderCode).toHaveBeenCalledTimes(1);
    expect(bouton('Recevoir le code')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('six chiffres confirment : la session prend le compte à jour, puis « confirme »', async () => {
    await creer();
    await auCode();
    await saisir('Code à 6 chiffres', '12345');
    expect([...el.querySelectorAll('.code span')].map((s) => s.textContent?.trim())).toEqual(['1', '2', '3', '4', '5', '']);
    expect(confirmer).not.toHaveBeenCalled();

    await saisir('Code à 6 chiffres', '123456');
    expect(confirmer).toHaveBeenCalledWith('+237677001122', '123456');
    expect(connecte).toHaveBeenCalledWith(confirmeAvecNumero);
    expect(emis).toEqual([confirmeAvecNumero]);
    expect(sessionsAvant).toEqual([1]);
  });

  it('le code collé avec des espaces part aussi', async () => {
    await creer();
    await auCode();
    await saisir('Code à 6 chiffres', '123 456');
    expect(champ('Code à 6 chiffres').value).toBe('123456');
    expect(confirmer).toHaveBeenCalledWith('+237677001122', '123456');
  });

  it('code faux : essais restants, le champ vidé et focalisé', async () => {
    confirmer
      .mockReturnValueOnce(refus(422, 'code_invalide', { attempts_left: 4 }))
      .mockReturnValueOnce(refus(422, 'code_invalide', { attempts_left: 1 }));
    await creer();
    await auCode();
    await saisir('Code à 6 chiffres', '111111');
    expect(texte('[role="alert"]')).toBe('Code incorrect. Il vous reste 4 essais.');
    expect(champ('Code à 6 chiffres').value).toBe('');
    expect(document.activeElement).toBe(champ('Code à 6 chiffres'));

    await saisir('Code à 6 chiffres', '222222');
    expect(texte('[role="alert"]')).toBe('Code incorrect. Il vous reste 1 essai.');
    expect(emis).toEqual([]);
  });

  it("trop tôt : le délai, toujours à l'étape envoi", async () => {
    demanderCode.mockReturnValue(refus(429, 'trop_tot', { retry_after: 30 }, 30));
    await creer();
    await auCode();
    expect(texte('[role="alert"]')).toBe('Attendez 30 secondes avant de redemander un code.');
    expect(bouton('Recevoir le code')).toBeDefined();
  });

  it.each([
    ['envoi', 'trop_de_codes', 429, "Trop de codes demandés pour ce numéro aujourd'hui. Réessayez demain."],
    ['envoi', 'trop_de_demandes', 429, "Trop d'essais. Réessayez dans une minute."],
    ['code', 'code_expire', 422, 'Ce code a expiré. Demandez-en un nouveau.'],
    ['code', 'trop_d_essais', 422, "Trop d'essais avec ce code. Demandez-en un nouveau."],
    ['code', 'trop_de_demandes', 429, "Trop d'essais. Réessayez dans une minute."],
  ])("à l'étape %s, %s : son message", async (etape, code, statut, message) => {
    (etape === 'envoi' ? demanderCode : confirmer).mockReturnValue(refus(statut, code));
    await creer();
    await auCode();
    if (etape === 'code') {
      await saisir('Code à 6 chiffres', '123456');
    }
    expect(texte('[role="alert"]')).toBe(message);
  });

  it('sans réseau : vérifier la connexion, puis réessayer avec le même code', async () => {
    const coupure = () => throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable."));
    demanderCode.mockReturnValueOnce(coupure());
    confirmer.mockReturnValueOnce(coupure());
    await creer();
    await auCode();
    expect(texte('[role="alert"]')).toBe('Vérifiez votre connexion, puis réessayez.');
    expect(bouton('Réessayer')).toBeUndefined();

    await cliquer('Recevoir le code');
    await saisir('Code à 6 chiffres', '123456');
    expect(texte('[role="alert"]')).toBe('Vérifiez votre connexion, puis réessayez.');
    expect(champ('Code à 6 chiffres').value).toBe('123456');

    await cliquer('Réessayer');
    expect(confirmer).toHaveBeenCalledTimes(2);
    expect(emis).toEqual([confirmeAvecNumero]);
  });

  it('déjà confirmé (409) : le compte relu, la session à jour, puis « confirme » sans code', async () => {
    demanderCode.mockReturnValue(refus(409, 'deja_confirme'));
    await creer();
    await auCode();
    expect(moi).toHaveBeenCalledTimes(1);
    expect(connecte).toHaveBeenCalledWith(confirmeAvecNumero);
    expect(emis).toEqual([confirmeAvecNumero]);
    expect(sessionsAvant).toEqual([1]);
    expect(confirmer).not.toHaveBeenCalled();
  });

  it('session expirée (401) : la session oubliée, et quoi faire', async () => {
    demanderCode.mockReturnValue(throwError(() => new ErreurApi(401, null, 'Unauthenticated.')));
    await creer();
    await auCode();
    expect(expiree).toHaveBeenCalledTimes(1);
    expect(texte('[role="alert"]')).toBe("Votre session a expiré : fermez cette fenêtre et renvoyez l'annonce.");
    expect(emis).toEqual([]);
  });
});
