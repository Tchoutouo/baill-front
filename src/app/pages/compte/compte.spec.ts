import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { brice as compteDuCode } from '../../../testing/code-sms';
import { FormulaireConnexionFactice } from '../../../testing/connexion';
import { AuthApi, CorpsMoi } from '../../api/auth.api';
import { ErreurApi } from '../../api/erreurs';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { FeuilleConnexion } from '../../ui/connexion/feuille-connexion';
import { FormulaireConnexion } from '../../ui/connexion/formulaire-connexion';
import { Compte } from './compte';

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

describe('Compte', () => {
  let fixture: ComponentFixture<Compte>;
  let el: HTMLElement;
  let modifierMoi: ReturnType<typeof vi.fn<(corps: CorpsMoi) => Observable<User>>>;
  let deconnecter: ReturnType<typeof vi.fn<() => Promise<void>>>;
  let expiree: ReturnType<typeof vi.fn<() => void>>;
  let connecte: ReturnType<typeof vi.fn<(u: User) => void>>;
  let utilisateur: WritableSignal<User | null>;

  beforeEach(() => {
    modifierMoi = vi.fn((corps: CorpsMoi) => of({ ...brice, ...corps }));
    deconnecter = vi.fn(async () => undefined);
    // Comme la vraie session : le compte est oublié.
    expiree = vi.fn(() => utilisateur.set(null));
  });

  async function creer(u: User = brice, equipe = false): Promise<void> {
    utilisateur = signal<User | null>(u);
    connecte = vi.fn((x: User) => utilisateur.set(x));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthApi, useValue: { modifierMoi } },
        { provide: SessionService, useValue: { utilisateur, estEquipe: signal(equipe), connecte, deconnecter, expiree } },
      ],
    });
    TestBed.overrideComponent(FeuilleConnexion, { remove: { imports: [FormulaireConnexion] }, add: { imports: [FormulaireConnexionFactice] } });
    fixture = TestBed.createComponent(Compte);
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const texte = (s: string) => propre(el.querySelector(s)?.textContent);
  const href = (nom: string) => [...el.querySelectorAll('a')].find((a) => propre(a.textContent) === nom)?.getAttribute('href');
  const erreurs = () => [...el.querySelectorAll('.erreur')].map((p) => propre(p.textContent));
  const messages = () => TestBed.inject(MessagesService).messages().map(({ texte, type }) => ({ texte, type }));

  function champ(nom: string): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
    const c = label?.control;
    if (!c) {
      throw new Error(`Pas de champ « ${nom} »`);
    }
    return c as HTMLInputElement;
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
    const b = [...el.querySelectorAll('button')].find((x) => propre(x.textContent) === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    b.click();
    await stable();
  }

  it('bonjour, numéro, raccourcis et profil rempli', async () => {
    await creer();
    expect(texte('h1')).toBe('Bonjour Brice');
    expect(texte('.numero')).toBe('Numéro : +237 6 99 12 34 56');
    expect(href('Mes annonces')).toBe('/compte/annonces');
    expect(href('Publier une annonce')).toBe('/publier');
    expect(href('Espace équipe')).toBeUndefined();
    expect(texte('h2')).toBe('Mon profil');
    expect(champ('Prénom').value).toBe('Brice');
    expect(champ('Nom').value).toBe('Talla');
    expect(champ('Courriel (facultatif)').value).toBe('');
    expect(champ('Courriel (facultatif)').type).toBe('email');
    expect(texte('legend')).toBe('Langue des SMS');
    expect(champ('Français').checked).toBe(true);
    expect(champ('English').checked).toBe(false);
    expect(TestBed.inject(Title).getTitle()).toBe('Mon compte | BailleurNet');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex,follow');
  });

  it('sans numéro, pas de ligne « Numéro »', async () => {
    await creer({ ...brice, phone: null, email: 'awa@exemple.cm' });
    expect(el.querySelector('.numero')).toBeNull();
    expect(texte('h1')).toBe('Bonjour Brice');
  });

  it('sans prénom : « Mon compte »', async () => {
    await creer({ ...brice, first_name: null });
    expect(texte('h1')).toBe('Mon compte');
  });

  it('enregistre le profil', async () => {
    await creer();
    await cliquer('Enregistrer');
    expect(modifierMoi).toHaveBeenCalledWith({ first_name: 'Brice', last_name: 'Talla', email: null, locale: 'fr' });
    expect(connecte).toHaveBeenCalledTimes(1);
    expect(messages()).toEqual([{ texte: 'Profil enregistré.', type: 'info' }]);
  });

  it('les changements partent nettoyés', async () => {
    await creer();
    await saisir('Prénom', '  Brice-Aimé ');
    await saisir('Courriel (facultatif)', ' brice@exemple.cm ');
    champ('English').click();
    await stable();
    await cliquer('Enregistrer');
    expect(modifierMoi).toHaveBeenCalledWith({ first_name: 'Brice-Aimé', last_name: 'Talla', email: 'brice@exemple.cm', locale: 'en' });
  });

  it('champs requis et courriel : messages, aucun envoi, focus sur le premier', async () => {
    await creer();
    await saisir('Prénom', '   ');
    await saisir('Nom', '');
    await saisir('Courriel (facultatif)', 'brice@');
    await cliquer('Enregistrer');
    expect(erreurs()).toEqual(['Indiquez votre prénom.', 'Indiquez votre nom.', 'Adresse de courriel invalide, par exemple nom@exemple.com.']);
    expect(champ('Prénom').getAttribute('aria-invalid')).toBe('true');
    expect(champ('Prénom').maxLength).toBe(60);
    expect(document.activeElement).toBe(champ('Prénom'));
    expect(modifierMoi).not.toHaveBeenCalled();
  });

  it('422 : les messages sous les champs', async () => {
    modifierMoi.mockReturnValue(
      throwError(() => new ErreurApi(422, null, 'The given data was invalid.', { email: ['Ce courriel est déjà utilisé.'] })),
    );
    await creer();
    await saisir('Courriel (facultatif)', 'brice@exemple.cm');
    await cliquer('Enregistrer');
    expect(erreurs()).toEqual(['Ce courriel est déjà utilisé.']);
    expect(document.activeElement).toBe(champ('Courriel (facultatif)'));
    expect(messages()).toEqual([]);
  });

  it('sans réseau : un message, le formulaire gardé', async () => {
    modifierMoi.mockReturnValue(throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable.")));
    await creer();
    await saisir('Nom', 'Talla Ngono');
    await cliquer('Enregistrer');
    expect(messages()).toEqual([
      { texte: "Le profil n'a pas pu être enregistré. Vérifiez votre connexion, puis réessayez.", type: 'erreur' },
    ]);
    expect(champ('Nom').value).toBe('Talla Ngono');
  });

  const feuilleOuverte = () => propre(el.querySelector('dialog[open]')?.textContent);
  const expiree401 = () => throwError(() => new ErreurApi(401, null, 'Unauthenticated.'));

  it('session expirée : la connexion sur la page, la saisie gardée, puis le même profil', async () => {
    modifierMoi.mockReturnValueOnce(expiree401());
    await creer({ ...brice, phone: compteDuCode.phone });
    const aller = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await saisir('Prénom', 'Brice-Arthur');
    await cliquer('Enregistrer');
    expect(expiree).toHaveBeenCalledTimes(1);
    expect(feuilleOuverte()).toContain('Connectez-vous');
    expect(fixture.debugElement.query(By.directive(FormulaireConnexionFactice)).componentInstance.identifiant()).toBe('6 77 00 11 22');
    expect(champ('Prénom').value).toBe('Brice-Arthur');

    await cliquer('Connecté');
    expect(modifierMoi).toHaveBeenCalledTimes(2);
    expect(modifierMoi.mock.calls[1]).toEqual(modifierMoi.mock.calls[0]);
    expect(modifierMoi.mock.calls[1][0].first_name).toBe('Brice-Arthur');
    expect(aller).not.toHaveBeenCalled();
    expect(messages()).toEqual([{ texte: 'Profil enregistré.', type: 'info' }]);
    expect(champ('Prénom').value).toBe('Brice-Arthur');
  });

  it("un autre compte (autre id) : le profil n'est pas enregistré", async () => {
    modifierMoi.mockReturnValueOnce(expiree401());
    await creer({ ...brice, id: 8 });
    await saisir('Prénom', 'Brice-Arthur');
    await cliquer('Enregistrer');
    await cliquer('Connecté');
    expect(modifierMoi).toHaveBeenCalledTimes(1);
    expect(messages()).toEqual([{ texte: "Connecté avec un autre compte : le profil n'a pas été enregistré.", type: 'erreur' }]);
  });

  it('le même compte avec un autre numéro (même id) : le profil est enregistré', async () => {
    modifierMoi.mockReturnValueOnce(expiree401());
    await creer();
    await saisir('Prénom', 'Brice-Arthur');
    await cliquer('Enregistrer');
    await cliquer('Connecté');
    expect(modifierMoi).toHaveBeenCalledTimes(2);
    expect(messages()).toEqual([{ texte: 'Profil enregistré.', type: 'info' }]);
  });

  it('session expirée, compte sans numéro : son email pré-remplit la connexion', async () => {
    modifierMoi.mockReturnValueOnce(expiree401());
    await creer({ ...brice, phone: null, email: 'awa@exemple.cm' });
    await saisir('Prénom', 'Awa');
    await cliquer('Enregistrer');
    expect(fixture.debugElement.query(By.directive(FormulaireConnexionFactice)).componentInstance.identifiant()).toBe('awa@exemple.cm');
  });

  it('session expirée, feuille fermée : rien ne part, la page et la saisie restent', async () => {
    modifierMoi.mockReturnValueOnce(expiree401());
    await creer();
    await saisir('Prénom', 'Brice-Arthur');
    await cliquer('Enregistrer');
    el.querySelector<HTMLButtonElement>('dialog[open] button[aria-label="Fermer"]')!.click();
    await stable();
    expect(feuilleOuverte()).toBe('');
    expect(modifierMoi).toHaveBeenCalledTimes(1);
    expect(champ('Prénom').value).toBe('Brice-Arthur');
  });

  it("Espace équipe pour l'équipe seulement", async () => {
    await creer(brice, true);
    expect(href('Espace équipe')).toBe('/equipe');
  });

  it('Se déconnecter', async () => {
    await creer();
    await cliquer('Se déconnecter');
    expect(deconnecter).toHaveBeenCalledTimes(1);
  });
});
