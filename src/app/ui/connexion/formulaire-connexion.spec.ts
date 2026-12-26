import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { brice } from '../../../testing/code-sms';
import { GoogleFactice } from '../../../testing/connexion';
import { AuthApi, CorpsInscription, ReponseOubli } from '../../api/auth.api';
import { ErreurApi } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { FormulaireConnexion, ModeConnexion } from './formulaire-connexion';
import { GoogleIdentite } from './google';

const tic = () => new Promise((r) => setTimeout(r));

describe('FormulaireConnexion', () => {
  let fixture: ComponentFixture<FormulaireConnexion>;
  let el: HTMLElement;
  let connecter: ReturnType<typeof vi.fn<(identifiant: string, password: string) => Observable<{ user: User }>>>;
  let inscrire: ReturnType<typeof vi.fn<(corps: CorpsInscription) => Observable<{ user: User; created: boolean }>>>;
  let oublie: ReturnType<typeof vi.fn<(identifiant: string, locale: string) => Observable<ReponseOubli>>>;
  let nouveauMotDePasse: ReturnType<
    typeof vi.fn<(corps: { identifiant: string; password: string; token?: string; code?: string }) => Observable<{ user: User }>>
  >;
  let googleApi: ReturnType<typeof vi.fn<(credential: string, locale: string) => Observable<{ user: User; created: boolean }>>>;
  let connecteSession: ReturnType<typeof vi.fn<(u: User) => void>>;
  let google: GoogleFactice;
  let emis: User[];

  beforeEach(() => {
    connecter = vi.fn(() => of({ user: brice }));
    inscrire = vi.fn(() => of({ user: brice, created: true }));
    oublie = vi.fn(() => of<ReponseOubli>({ canal: 'sms', expires_in: 600, resend_in: 60 }));
    nouveauMotDePasse = vi.fn(() => of({ user: brice }));
    googleApi = vi.fn(() => of({ user: brice, created: false }));
    connecteSession = vi.fn();
    google = new GoogleFactice();
  });

  async function creer(entrees: { mode?: ModeConnexion; identifiant?: string } = {}): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthApi, useValue: { connecter, inscrire, oublie, nouveauMotDePasse, google: googleApi } },
        { provide: SessionService, useValue: { connecte: connecteSession } },
        { provide: AIDE_WHATSAPP, useValue: '+237 6 99 00 00 00' },
        { provide: GoogleIdentite, useValue: google },
      ],
    });
    fixture = TestBed.createComponent(FormulaireConnexion);
    if (entrees.mode) {
      fixture.componentRef.setInput('mode', entrees.mode);
    }
    if (entrees.identifiant !== undefined) {
      fixture.componentRef.setInput('identifiant', entrees.identifiant);
    }
    emis = [];
    fixture.componentInstance.connecte.subscribe((u) => emis.push(u));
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
  const alerte = () => texte('[role="alert"]');
  const erreurs = () => [...el.querySelectorAll('.erreur')].map((p) => propre(p.textContent));
  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));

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

  it('connexion : email ou numéro et mot de passe', async () => {
    await creer();
    await saisir('Email ou numéro', '699 12 34 56');
    await saisir('Mot de passe', 'secret-123');
    await cliquer('Se connecter');
    expect(connecter).toHaveBeenCalledWith('+237699123456', 'secret-123');
    expect(connecteSession).toHaveBeenCalledWith(brice);
    expect(emis).toEqual([brice]);

    await saisir('Email ou numéro', 'Awa@Exemple.cm');
    await saisir('Mot de passe', 'secret-123');
    await cliquer('Se connecter');
    expect(connecter).toHaveBeenLastCalledWith('awa@exemple.cm', 'secret-123');
  });

  it('connexion : champs vides', async () => {
    await creer();
    await cliquer('Se connecter');
    expect(erreurs()).toEqual(['Indiquez votre email ou votre numéro.', 'Indiquez votre mot de passe.']);
    expect(connecter).not.toHaveBeenCalled();
    const mdp = champ('Mot de passe');
    expect(mdp.getAttribute('aria-invalid')).toBe('true');
    expect(propre(el.querySelector(`[id="${mdp.getAttribute('aria-describedby')}"]`)?.textContent)).toBe('Indiquez votre mot de passe.');
    expect(document.activeElement).toBe(champ('Email ou numéro'));

    await saisir('Email ou numéro', 'bonjour');
    expect(erreurs()).toEqual(['Indiquez un email ou un numéro camerounais.', 'Indiquez votre mot de passe.']);
  });

  it('connexion : identifiants refusés', async () => {
    connecter.mockReturnValue(throwError(() => new ErreurApi(422, 'identifiants_invalides', 'Email, numéro ou mot de passe incorrect.')));
    await creer();
    await saisir('Email ou numéro', '6 99 12 34 56');
    await saisir('Mot de passe', 'pas-le-bon');
    await cliquer('Se connecter');
    expect(alerte()).toBe('Email, numéro ou mot de passe incorrect.');
    expect(champ('Mot de passe').value).toBe('');
    expect(champ('Email ou numéro').value).toBe('6 99 12 34 56');
    expect(erreurs()).toEqual([]);
    expect(emis).toEqual([]);
    expect(connecteSession).not.toHaveBeenCalled();
  });

  it("connexion : trop d'essais", async () => {
    connecter.mockReturnValue(throwError(() => new ErreurApi(429, 'trop_de_tentatives', 'Trop.', {}, 42)));
    await creer();
    await saisir('Email ou numéro', '6 99 12 34 56');
    await saisir('Mot de passe', 'pas-le-bon');
    await cliquer('Se connecter');
    expect(alerte()).toBe("Trop d'essais. Réessayez dans 42 secondes.");
  });

  it('connexion : compte bloqué', async () => {
    connecter.mockReturnValue(throwError(() => new ErreurApi(403, 'compte_bloque', 'Bloqué.')));
    await creer();
    await saisir('Email ou numéro', '6 99 12 34 56');
    await saisir('Mot de passe', 'mot-de-passe-1');
    await cliquer('Se connecter');
    expect(alerte()).toContain("Ce compte est bloqué. Pour en savoir plus, écrivez à l'aide.");
    expect(el.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('https://wa.me/237699000000');
  });

  it('réseau coupé', async () => {
    connecter.mockReturnValue(throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable.")));
    await creer();
    await saisir('Email ou numéro', '6 99 12 34 56');
    await saisir('Mot de passe', 'mot-de-passe-1');
    await cliquer('Se connecter');
    expect(alerte()).toBe('Connexion impossible pour le moment. Vérifiez votre réseau et réessayez.');
    expect(champ('Mot de passe').value).toBe('mot-de-passe-1');
  });

  it('inscription : prénom, nom, identifiant pré-rempli, mot de passe', async () => {
    await creer({ mode: 'inscription', identifiant: '6 77 00 11 22' });
    expect(champ('Email ou numéro').value).toBe('6 77 00 11 22');
    expect(texte('.aide')).toBe('8 caractères au moins.');
    await saisir('Prénom', ' Brice ');
    await saisir('Nom', 'Talla');
    await saisir('Mot de passe', '1234567');
    await cliquer('Créer mon compte');
    expect(erreurs()).toEqual(['Au moins 8 caractères.']);
    expect(inscrire).not.toHaveBeenCalled();

    await saisir('Mot de passe', '12345678');
    await cliquer('Créer mon compte');
    expect(inscrire).toHaveBeenCalledWith({ first_name: 'Brice', last_name: 'Talla', identifiant: '+237677001122', password: '12345678', locale: 'fr' });
    expect(connecteSession).toHaveBeenCalledWith(brice);
    expect(emis).toEqual([brice]);
    expect(messages()).toEqual(['Compte créé.']);
  });

  it('inscription : champs requis, et un mot de passe trop long', async () => {
    await creer({ mode: 'inscription' });
    await cliquer('Créer mon compte');
    expect(erreurs()).toEqual(['Indiquez votre prénom.', 'Indiquez votre nom.', 'Indiquez votre email ou votre numéro.', 'Choisissez un mot de passe.']);
    await saisir('Mot de passe', 'é'.repeat(37));
    expect(erreurs()).toContain('Mot de passe trop long : 72 caractères au plus.');
    expect(inscrire).not.toHaveBeenCalled();
  });

  it('inscription : identifiant déjà pris', async () => {
    const message = 'Ce numéro a déjà un compte : connectez-vous ou utilisez « Mot de passe oublié ».';
    inscrire.mockReturnValue(throwError(() => new ErreurApi(422, null, message, { identifiant: [message] })));
    await creer({ mode: 'inscription' });
    await saisir('Prénom', 'Brice');
    await saisir('Nom', 'Talla');
    await saisir('Email ou numéro', '6 99 12 34 56');
    await saisir('Mot de passe', '12345678');
    await cliquer('Créer mon compte');
    expect(erreurs()).toEqual([message]);

    await cliquer('Me connecter avec ce compte');
    expect(fixture.componentInstance.mode()).toBe('connexion');
    expect(champ('Email ou numéro').value).toBe('6 99 12 34 56');
    expect(champ('Mot de passe').value).toBe('');
    expect(erreurs()).toEqual([]);
  });

  it('inscription avec un email', async () => {
    inscrire.mockReturnValue(of({ user: { ...brice, phone: null, email: 'awa@exemple.cm' }, created: true }));
    await creer({ mode: 'inscription' });
    await saisir('Prénom', 'Awa');
    await saisir('Nom', 'Ngono');
    await saisir('Email ou numéro', 'Awa@Exemple.cm');
    await saisir('Mot de passe', '12345678');
    await cliquer('Créer mon compte');
    expect(inscrire).toHaveBeenCalledWith({ first_name: 'Awa', last_name: 'Ngono', identifiant: 'awa@exemple.cm', password: '12345678', locale: 'fr' });
    expect(messages()).toEqual(['Compte créé. Un lien de confirmation vient de partir à awa@exemple.cm.']);
  });

  it("changer de mode garde l'identifiant et vide le mot de passe", async () => {
    await creer();
    await saisir('Email ou numéro', 'awa@exemple.cm');
    await saisir('Mot de passe', 'secret-123');
    await cliquer('Créer un compte');
    expect(fixture.componentInstance.mode()).toBe('inscription');
    expect(champ('Email ou numéro').value).toBe('awa@exemple.cm');
    expect(champ('Mot de passe').value).toBe('');

    await saisir('Mot de passe', 'autre-secret');
    await cliquer('Se connecter');
    expect(fixture.componentInstance.mode()).toBe('connexion');
    expect(champ('Mot de passe').value).toBe('');

    await cliquer('Se connecter');
    expect(erreurs()).toEqual(['Indiquez votre mot de passe.']);
    await cliquer('Mot de passe oublié ?');
    expect(champ('Email ou numéro').value).toBe('awa@exemple.cm');
    expect(el.querySelector('input[type="password"]')).toBeNull();
    expect(erreurs()).toEqual([]);

    // Le mode donné par la page vide aussi le mot de passe.
    await cliquer('Retour à la connexion');
    await saisir('Mot de passe', 'secret-123');
    fixture.componentRef.setInput('mode', 'inscription');
    await stable();
    expect(champ('Mot de passe').value).toBe('');
    expect(champ('Email ou numéro').value).toBe('awa@exemple.cm');
  });

  it('oubli par email : réponse neutre', async () => {
    oublie.mockReturnValue(of<ReponseOubli>({ canal: 'email' }));
    await creer({ mode: 'oubli' });
    await saisir('Email ou numéro', 'awa@exemple.cm');
    await cliquer('Recevoir un lien ou un code');
    expect(oublie).toHaveBeenCalledWith('awa@exemple.cm', 'fr');
    expect(texte('[role="status"]')).toBe('Si un compte utilise cette adresse, un lien vient de partir. Il est valable 60 minutes.');
    expect(el.querySelector('input[autocomplete="one-time-code"]')).toBeNull();
  });

  it('oubli : identifiant vide', async () => {
    await creer({ mode: 'oubli' });
    await cliquer('Recevoir un lien ou un code');
    expect(erreurs()).toEqual(['Indiquez votre email ou votre numéro.']);
    expect(oublie).not.toHaveBeenCalled();
  });

  it('oubli par numéro : code et nouveau mot de passe', async () => {
    await creer({ mode: 'oubli' });
    await saisir('Email ou numéro', '6 99 12 34 56');
    await cliquer('Recevoir un lien ou un code');
    expect(oublie).toHaveBeenCalledWith('+237699123456', 'fr');
    expect(texte('[role="status"]')).toBe('Si un compte utilise ce numéro, un code vient de partir par SMS. Il est valable 10 minutes.');
    expect(erreurs()).toEqual([]);
    const code = champ('Code reçu par SMS');
    expect(code.getAttribute('autocomplete')).toBe('one-time-code');
    expect(code.getAttribute('inputmode')).toBe('numeric');
    expect(champ('Nouveau mot de passe').getAttribute('autocomplete')).toBe('new-password');

    await cliquer('Changer le mot de passe');
    expect(erreurs()).toEqual(['Indiquez le code reçu par SMS.', 'Choisissez un mot de passe.']);
    await saisir('Code reçu par SMS', '12345');
    expect(erreurs()).toEqual(['Le code a 6 chiffres.', 'Choisissez un mot de passe.']);
    await saisir('Code reçu par SMS', '123 456');
    await saisir('Nouveau mot de passe', 'nouveau-mdp-1');
    await cliquer('Changer le mot de passe');
    expect(nouveauMotDePasse).toHaveBeenCalledWith({ identifiant: '+237699123456', code: '123456', password: 'nouveau-mdp-1' });
    expect(connecteSession).toHaveBeenCalledWith(brice);
    expect(emis).toEqual([brice]);
    expect(messages()).toEqual(['Mot de passe changé. Ajoutez un email dans votre compte : la prochaine fois, un lien suffira.']);
  });

  it('oubli par numéro, compte avec un email : « Mot de passe changé. »', async () => {
    nouveauMotDePasse.mockReturnValue(of({ user: { ...brice, email: 'brice@exemple.cm' } }));
    await creer({ mode: 'oubli', identifiant: '6 99 12 34 56' });
    await cliquer('Recevoir un lien ou un code');
    await saisir('Code reçu par SMS', '123456');
    await saisir('Nouveau mot de passe', 'nouveau-mdp-1');
    await cliquer('Changer le mot de passe');
    expect(messages()).toEqual(['Mot de passe changé.']);
  });

  it('oubli : changer le numéro cache le code', async () => {
    await creer({ mode: 'oubli', identifiant: '6 99 12 34 56' });
    await cliquer('Recevoir un lien ou un code');
    expect(el.querySelector('input[autocomplete="one-time-code"]')).not.toBeNull();
    await saisir('Email ou numéro', '6 77 00 11 22');
    expect(el.querySelector('input[autocomplete="one-time-code"]')).toBeNull();
  });

  it('oubli : code refusé', async () => {
    nouveauMotDePasse.mockReturnValue(throwError(() => new ErreurApi(422, 'code_invalide', 'Code incorrect.', {}, null, { attempts_left: 2 })));
    await creer({ mode: 'oubli', identifiant: '6 99 12 34 56' });
    await cliquer('Recevoir un lien ou un code');
    await saisir('Code reçu par SMS', '000000');
    await saisir('Nouveau mot de passe', 'nouveau-mdp-1');
    await cliquer('Changer le mot de passe');
    expect(alerte()).toBe('Code incorrect. Il vous reste 2 essais.');
    expect(emis).toEqual([]);
  });

  it('oubli : renvoyer le code', async () => {
    await creer({ mode: 'oubli', identifiant: '6 99 12 34 56' });
    await cliquer('Recevoir un lien ou un code');
    await cliquer('Renvoyer le code');
    expect(oublie).toHaveBeenCalledTimes(2);
    expect(oublie).toHaveBeenLastCalledWith('+237699123456', 'fr');

    oublie.mockReturnValue(throwError(() => new ErreurApi(429, 'trop_tot', 'Trop tôt.', {}, 30)));
    await cliquer('Renvoyer le code');
    expect(alerte()).toBe('Attendez 30 secondes avant de redemander un code.');
  });

  it('afficher le mot de passe', async () => {
    await creer();
    const b = bouton('Afficher le mot de passe');
    expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(champ('Mot de passe').type).toBe('password');
    b.click();
    await stable();
    expect(champ('Mot de passe').type).toBe('text');
    expect(b.getAttribute('aria-pressed')).toBe('true');
    b.click();
    await stable();
    expect(champ('Mot de passe').type).toBe('password');
  });

  it('autocomplete', async () => {
    await creer();
    expect(champ('Email ou numéro').getAttribute('autocomplete')).toBe('username');
    expect(champ('Mot de passe').getAttribute('autocomplete')).toBe('current-password');
    await cliquer('Créer un compte');
    expect(champ('Mot de passe').getAttribute('autocomplete')).toBe('new-password');
    expect(champ('Prénom').getAttribute('autocomplete')).toBe('given-name');
    expect(champ('Nom').getAttribute('autocomplete')).toBe('family-name');
  });
  describe('Google', () => {
    const boutonGoogle = () => el.querySelector('bn-bouton-google');
    const ou = () => el.querySelector('.ou');

    it('Google : connecté', async () => {
      await creer();
      expect(boutonGoogle()).not.toBeNull();
      expect(propre(ou()?.textContent)).toBe('ou');
      google.repondre('jeton');
      await stable();
      expect(googleApi).toHaveBeenCalledWith('jeton', 'fr');
      expect(connecteSession).toHaveBeenCalledWith(brice);
      expect(emis).toEqual([brice]);
      expect(messages()).toEqual([]);
    });

    it('Google : nouveau compte', async () => {
      googleApi.mockReturnValue(of({ user: brice, created: true }));
      await creer();
      google.repondre('jeton');
      await stable();
      expect(messages()).toEqual(['Compte créé.']);
      expect(emis).toEqual([brice]);
    });

    it('Google : email non confirmé', async () => {
      googleApi.mockReturnValue(throwError(() => new ErreurApi(409, 'email_non_confirme', 'Non confirmé.', {}, null, { email: 'awa@gmail.com' })));
      await creer();
      await saisir('Mot de passe', 'secret-123');
      google.repondre('jeton');
      await stable();
      expect(alerte()).toContain(
        "Un compte utilise déjà cet email sans l'avoir confirmé. Connectez-vous avec votre mot de passe, ou utilisez « Mot de passe oublié ».",
      );
      expect(emis).toEqual([]);

      await cliquer('Mot de passe oublié');
      expect(fixture.componentInstance.mode()).toBe('oubli');
      expect(champ('Email ou numéro').value).toBe('awa@gmail.com');
      expect(el.querySelector('[role="alert"]')).toBeNull();
    });

    it('Google : déjà lié à un autre compte Google', async () => {
      googleApi.mockReturnValue(throwError(() => new ErreurApi(409, 'compte_google_different', 'Déjà lié.')));
      await creer();
      google.repondre('jeton');
      await stable();
      expect(alerte()).toBe('Ce compte est déjà lié à un autre compte Google.');
    });

    it('Google : échec', async () => {
      googleApi.mockReturnValue(throwError(() => new ErreurApi(422, 'google_invalide', 'Invalide.')));
      await creer();
      google.repondre('jeton');
      await stable();
      expect(alerte()).toBe("La connexion avec Google n'a pas abouti. Réessayez, ou utilisez votre mot de passe.");

      googleApi.mockReturnValue(throwError(() => new ErreurApi(503, 'google_indisponible', 'Indisponible.')));
      google.repondre('jeton');
      await stable();
      expect(alerte()).toBe("La connexion avec Google n'a pas abouti. Réessayez, ou utilisez votre mot de passe.");
    });

    it('Google : compte bloqué', async () => {
      googleApi.mockReturnValue(throwError(() => new ErreurApi(403, 'compte_bloque', 'Bloqué.')));
      await creer();
      google.repondre('jeton');
      await stable();
      expect(alerte()).toContain('Ce compte est bloqué.');
    });

    it('sans Google : ni bouton ni « ou »', async () => {
      google.disponible = false;
      await creer();
      expect(boutonGoogle()).toBeNull();
      expect(ou()).toBeNull();
      expect(champ('Email ou numéro')).toBeTruthy();
    });

    it('script de Google indisponible : ni bouton visible ni « ou »', async () => {
      google.reponse = false;
      await creer();
      expect(boutonGoogle()?.classList.contains('visible')).toBe(false);
      expect(ou()).toBeNull();
      await saisir('Email ou numéro', '6 99 12 34 56');
      await saisir('Mot de passe', 'secret-123');
      await cliquer('Se connecter');
      expect(connecter).toHaveBeenCalledWith('+237699123456', 'secret-123');
    });

    it('inscription : le bouton dit « S’inscrire avec Google »', async () => {
      await creer();
      expect(google.appels.at(-1)?.texte).toBe('continue_with');
      await cliquer('Créer un compte');
      expect(google.appels.at(-1)?.texte).toBe('signup_with');
      await cliquer('Se connecter');
      expect(google.appels.at(-1)?.texte).toBe('continue_with');
      await cliquer('Mot de passe oublié ?');
      expect(boutonGoogle()).toBeNull();
      expect(ou()).toBeNull();
    });
  });
});
