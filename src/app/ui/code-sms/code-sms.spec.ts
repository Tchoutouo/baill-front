import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AuthApi, CorpsVerification } from '../../api/auth.api';
import { ErreurApi } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { CodeSms } from './code-sms';

/** Laisse Angular rafraîchir la vue après un clic ou une saisie. */
const tic = () => new Promise((r) => setTimeout(r));

const brice: User = {
  id: 7,
  phone: '+237699123456',
  first_name: 'Brice',
  last_name: 'Talla',
  email: null,
  email_verified: false,
  role: 'annonceur',
  locale: 'fr',
  created_at: null,
};

type Envoi = { expires_in: number; resend_in: number };

describe('CodeSms', () => {
  let fixture: ComponentFixture<CodeSms>;
  let el: HTMLElement;
  let demanderCode: ReturnType<typeof vi.fn<(phone: string, locale: string) => Observable<Envoi>>>;
  let verifier: ReturnType<typeof vi.fn<(corps: CorpsVerification) => Observable<{ user: User; created: boolean }>>>;
  let connecte: ReturnType<typeof vi.fn<(u: User) => void>>;
  let emis: User[];
  /** Combien de fois la session était déjà ouverte au moment où « connecte » est émis. */
  let sessionsAvant: number[];

  beforeEach(() => {
    demanderCode = vi.fn((_phone: string, _locale: string) => of({ expires_in: 600, resend_in: 60 }));
    verifier = vi.fn((_corps: CorpsVerification) => of({ user: brice, created: false }));
    connecte = vi.fn((_u: User) => undefined);
  });
  afterEach(() => vi.useRealTimers());

  async function creer(options: { aide?: string; telephone?: string | null; locale?: string; titreVerification?: boolean } = {}): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthApi, useValue: { demanderCode, verifier } },
        { provide: SessionService, useValue: { connecte } },
        { provide: LOCALE_ID, useValue: options.locale ?? 'fr' },
        { provide: AIDE_WHATSAPP, useValue: options.aide ?? '' },
      ],
    });
    fixture = TestBed.createComponent(CodeSms);
    if (options.telephone !== undefined) {
      fixture.componentRef.setInput('telephone', options.telephone);
    }
    if (options.titreVerification !== undefined) {
      fixture.componentRef.setInput('titreVerification', options.titreVerification);
    }
    emis = [];
    sessionsAvant = [];
    fixture.componentInstance.connecte.subscribe((u) => {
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
  async function auCode(): Promise<void> {
    await saisir('Numéro de téléphone', '6 99 12 34 56');
    await cliquer('Recevoir le code');
  }
  const erreursDeChamp = () => [...el.querySelectorAll('.erreur')].map((p) => propre(p.textContent));
  const refus = (statut: number, code: string, donnees: Record<string, unknown> = {}, retryAfter: number | null = null) =>
    throwError(() => new ErreurApi(statut, code, 'Refusé.', {}, retryAfter, { code, ...donnees }));

  it('le numéro : préfixe, exemple et aide', async () => {
    await creer();
    const c = champ('Numéro de téléphone');
    expect(c.type).toBe('tel');
    expect(c.getAttribute('inputmode')).toBe('tel');
    expect(c.getAttribute('autocomplete')).toBe('tel-national');
    expect(c.placeholder).toBe('6 99 12 34 56');
    expect(texte('.prefixe')).toBe('+237');
    expect(texte('.aide')).toBe('Nous vous envoyons un code par SMS.');
    expect(bouton('Recevoir le code')?.type).toBe('submit');
  });

  it('numéro tapé avec des espaces : envoyé normalisé', async () => {
    await creer();
    await auCode();
    expect(demanderCode).toHaveBeenCalledWith('+237699123456', 'fr');
    expect(texte('h2')).toBe('Vérifiez votre numéro');
    expect(document.activeElement).toBe(champ('Code à 6 chiffres'));
  });

  it('fixe ou numéro trop court : message, aucun appel', async () => {
    await creer();
    await saisir('Numéro de téléphone', '222 23 45 67');
    await cliquer('Recevoir le code');
    expect(erreursDeChamp()).toEqual(['Il faut un numéro de mobile (il commence par 6).']);
    expect(champ('Numéro de téléphone').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(champ('Numéro de téléphone'));

    await saisir('Numéro de téléphone', '69912345');
    await cliquer('Recevoir le code');
    expect(erreursDeChamp()).toEqual(['Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.']);

    await saisir('Numéro de téléphone', '');
    await cliquer('Recevoir le code');
    expect(erreursDeChamp()).toEqual(['Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.']);
    expect(demanderCode).not.toHaveBeenCalled();
  });

  it('un seul envoi à la fois', async () => {
    demanderCode.mockReturnValue(new Subject<Envoi>());
    await creer();
    await saisir('Numéro de téléphone', '699123456');
    await cliquer('Recevoir le code');
    await cliquer('Recevoir le code');
    expect(demanderCode).toHaveBeenCalledTimes(1);
    expect(bouton('Recevoir le code')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('dans une feuille qui porte déjà « Vérifiez votre numéro » : pas de second titre', async () => {
    await creer({ titreVerification: false });
    await auCode();
    expect(el.querySelector('h2')).toBeNull();
    expect(texte('.consigne')).toContain('Entrez le code reçu par SMS au');
  });

  it('pré-rempli avec le numéro donné', async () => {
    await creer({ telephone: '+237699123456' });
    expect(champ('Numéro de téléphone').value).toBe('6 99 12 34 56');
    await cliquer('Recevoir le code');
    expect(demanderCode).toHaveBeenCalledWith('+237699123456', 'fr');
  });

  it('texte de vérification et compte à rebours', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    await creer();
    await auCode();
    expect(texte('.consigne')).toBe('Entrez le code reçu par SMS au 6•• •• •• 56. Il est valable 10 minutes.');
    expect(texte('.renvoi')).toBe('Renvoyer le code dans 1:00');
    expect(bouton('Renvoyer le code')).toBeUndefined();

    vi.advanceTimersByTime(18_000);
    await stable();
    expect(texte('.renvoi')).toBe('Renvoyer le code dans 0:42');

    vi.advanceTimersByTime(42_000);
    await stable();
    expect(texte('.renvoi')).toBe('Renvoyer le code');

    await cliquer('Renvoyer le code');
    expect(demanderCode).toHaveBeenCalledTimes(2);
    expect(demanderCode).toHaveBeenLastCalledWith('+237699123456', 'fr');
    expect(texte('.renvoi')).toBe('Renvoyer le code dans 1:00');
    expect(document.activeElement).toBe(champ('Code à 6 chiffres'));
  });

  it('le 6e chiffre lance la vérification', async () => {
    await creer();
    await auCode();
    const c = champ('Code à 6 chiffres');
    expect(c.getAttribute('inputmode')).toBe('numeric');
    expect(c.getAttribute('autocomplete')).toBe('one-time-code');

    await saisir('Code à 6 chiffres', '12345');
    expect([...el.querySelectorAll('.code span')].map((s) => s.textContent?.trim())).toEqual(['1', '2', '3', '4', '5', '']);
    expect(verifier).not.toHaveBeenCalled();

    await saisir('Code à 6 chiffres', '123456');
    expect(verifier).toHaveBeenCalledWith({ phone: '+237699123456', code: '123456', locale: 'fr' });
    expect(connecte).toHaveBeenCalledWith(brice);
    expect(emis).toEqual([brice]);
    expect(sessionsAvant).toEqual([1]);
  });

  it('le code collé avec des espaces part aussi', async () => {
    await creer();
    await auCode();
    await saisir('Code à 6 chiffres', '123 456');
    expect(champ('Code à 6 chiffres').value).toBe('123456');
    expect(verifier).toHaveBeenCalledWith({ phone: '+237699123456', code: '123456', locale: 'fr' });
  });

  it('code faux : essais restants', async () => {
    verifier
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

  it('nouveau compte : les noms, puis le même code', async () => {
    verifier.mockReturnValueOnce(refus(422, 'noms_requis'));
    await creer();
    await auCode();
    await saisir('Code à 6 chiffres', '123456');
    expect(texte('h2')).toBe('Bienvenue sur BailleurNet');
    expect(texte('.consigne')).toBe("C'est votre première connexion : indiquez votre nom.");
    expect(document.activeElement).toBe(champ('Prénom'));
    expect(champ('Prénom').maxLength).toBe(60);
    expect(champ('Nom').maxLength).toBe(60);

    await cliquer('Continuer');
    expect(erreursDeChamp()).toEqual(['Indiquez votre prénom.', 'Indiquez votre nom.']);
    expect(document.activeElement).toBe(champ('Prénom'));
    expect(verifier).toHaveBeenCalledTimes(1);

    await saisir('Prénom', 'Brice');
    await saisir('Nom', ' Talla ');
    expect(erreursDeChamp()).toEqual([]);
    await cliquer('Continuer');
    expect(verifier).toHaveBeenLastCalledWith({
      phone: '+237699123456',
      code: '123456',
      first_name: 'Brice',
      last_name: 'Talla',
      locale: 'fr',
    });
    expect(emis).toEqual([brice]);
  });

  it('trop tôt', async () => {
    demanderCode.mockReturnValue(refus(429, 'trop_tot', { retry_after: 30 }, 30));
    await creer();
    await auCode();
    expect(texte('[role="alert"]')).toBe('Attendez 30 secondes avant de redemander un code.');
    expect(champ('Numéro de téléphone')).toBeTruthy();
  });

  it.each([
    ['numero', 'trop_de_codes', 429, "Trop de codes demandés pour ce numéro aujourd'hui. Réessayez demain."],
    ['numero', 'trop_de_demandes', 429, "Trop d'essais. Réessayez dans une minute."],
    ['code', 'code_expire', 422, 'Ce code a expiré. Demandez-en un nouveau.'],
    ['code', 'trop_d_essais', 422, "Trop d'essais avec ce code. Demandez-en un nouveau."],
    ['code', 'trop_de_demandes', 429, "Trop d'essais. Réessayez dans une minute."],
  ])('à l\'étape %s, %s : son message', async (etape, code, statut, message) => {
    (etape === 'numero' ? demanderCode : verifier).mockReturnValue(refus(statut, code));
    await creer();
    await auCode();
    if (etape === 'code') {
      await saisir('Code à 6 chiffres', '123456');
    }
    expect(texte('[role="alert"]')).toBe(message);
  });

  it("compte bloqué : le lien d'aide WhatsApp quand il existe", async () => {
    demanderCode.mockReturnValue(refus(403, 'compte_bloque'));
    await creer({ aide: '+237 6 00 00 00 00' });
    await auCode();
    expect(texte('[role="alert"]')).toBe('Ce compte est bloqué. Aide sur WhatsApp');
    const lien = el.querySelector<HTMLAnchorElement>('[role="alert"] a');
    expect(lien?.getAttribute('href')).toBe('https://wa.me/237600000000');
    expect(lien?.target).toBe('_blank');
  });

  it("compte bloqué sans numéro d'aide : le message seul", async () => {
    verifier.mockReturnValue(refus(403, 'compte_bloque'));
    await creer();
    await auCode();
    await saisir('Code à 6 chiffres', '123456');
    expect(texte('[role="alert"]')).toBe('Ce compte est bloqué.');
    expect(el.querySelector('[role="alert"] a')).toBeNull();
  });

  it('sans réseau : vérifier la connexion, puis réessayer avec le même code', async () => {
    const coupure = () => throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable."));
    demanderCode.mockReturnValueOnce(coupure());
    verifier.mockReturnValueOnce(coupure());
    await creer();
    await auCode();
    expect(texte('[role="alert"]')).toBe('Vérifiez votre connexion, puis réessayez.');
    expect(bouton('Réessayer')).toBeUndefined();

    await cliquer('Recevoir le code');
    await saisir('Code à 6 chiffres', '123456');
    expect(texte('[role="alert"]')).toBe('Vérifiez votre connexion, puis réessayez.');
    expect(champ('Code à 6 chiffres').value).toBe('123456');

    await cliquer('Réessayer');
    expect(verifier).toHaveBeenCalledTimes(2);
    expect(emis).toEqual([brice]);
  });

  it('Changer de numéro : retour au numéro, gardé', async () => {
    await creer();
    await auCode();
    await cliquer('Changer de numéro');
    expect(champ('Numéro de téléphone').value).toBe('6 99 12 34 56');
    expect(document.activeElement).toBe(champ('Numéro de téléphone'));
  });

  it('en anglais : les SMS en anglais', async () => {
    await creer({ locale: 'en' });
    await auCode();
    await saisir('Code à 6 chiffres', '123456');
    expect(demanderCode).toHaveBeenCalledWith('+237699123456', 'en');
    expect(verifier).toHaveBeenCalledWith({ phone: '+237699123456', code: '123456', locale: 'en' });
  });
});
