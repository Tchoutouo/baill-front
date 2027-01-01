import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { annonceBailleur } from '../../../testing/annonces';
import { brice } from '../../../testing/code-sms';
import { FormulaireConnexionFactice } from '../../../testing/connexion';
import { ActionBailleur, BailleurApi } from '../../api/bailleur.api';
import { AnnonceBailleur, User } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { referentielFactice } from '../../../testing/referentiel';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { AIDE_WHATSAPP } from '../../config';
import { FeuilleConnexion } from '../../ui/connexion/feuille-connexion';
import { FormulaireConnexion } from '../../ui/connexion/formulaire-connexion';
import { MesAnnonces } from './mes-annonces';

const tic = () => new Promise((r) => setTimeout(r));

function refusApi(statut: number, code: string): () => Observable<never> {
  return () => throwError(() => new HttpErrorResponse({ status: statut, error: { code, message: `Réponse ${code}` } }));
}

const QUARTIERS_PAR_VILLE: Record<string, string> = { 'yaounde/melen': 'Melen', 'douala/akwa': 'Akwa' };
const NOMS_DE_VILLES: Record<string, string> = { yaounde: 'Yaoundé', douala: 'Douala', garoua: 'Garoua' };

const enLigne = annonceBailleur();
const refusee = annonceBailleur({
  reference: 'BN-4822',
  title: 'Appartement à Essos',
  status: 'refusee',
  refusal: { code: 'photos', label: 'Photos floues', text: 'Merci de reprendre les photos.' },
  counters: { views: 0, whatsapp: 0, calls: 0 },
  published_at: null,
  confirm_before: null,
});

describe('MesAnnonces', () => {
  let fixture: ComponentFixture<MesAnnonces>;
  let el: HTMLElement;
  let utilisateur: WritableSignal<User | null>;
  let liste: Mock<() => Observable<AnnonceBailleur[]>>;
  let action: Mock<(ref: string, a: ActionBailleur) => Observable<AnnonceBailleur>>;
  let expiree: Mock<() => void>;

  beforeEach(() => {
    utilisateur = signal<User | null>(brice);
    liste = vi.fn(() => of([enLigne, refusee]));
    action = vi.fn(() => of(enLigne));
    expiree = vi.fn(() => utilisateur.set(null));
  });

  async function creerPage(options: { envoyee?: string; aide?: string } = {}): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: BailleurApi, useValue: { liste, action } },
        { provide: SessionService, useValue: { utilisateur, expiree, connecte: (u: User) => utilisateur.set(u) } },
        { provide: AIDE_WHATSAPP, useValue: options.aide ?? '' },
        {
          provide: ReferentielService,
          useValue: {
            ...referentielFactice(),
            nomQuartier: (ville: string, slug: string) => QUARTIERS_PAR_VILLE[`${ville}/${slug}`] ?? null,
            nomVille: (slug: string) => NOMS_DE_VILLES[slug] ?? slug,
          },
        },
      ],
    });
    TestBed.overrideComponent(FeuilleConnexion, { remove: { imports: [FormulaireConnexion] }, add: { imports: [FormulaireConnexionFactice] } });
    fixture = TestBed.createComponent(MesAnnonces);
    if (options.envoyee) {
      fixture.componentRef.setInput('envoyee', options.envoyee);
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
  // Les espaces insécables du français deviennent des espaces simples, comme dans propre().
  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));

  function carte(ref: string): HTMLElement {
    const c = [...el.querySelectorAll<HTMLElement>('article.annonce')].find((a) => a.textContent?.includes(ref));
    if (!c) {
      throw new Error(`Pas d'annonce ${ref}`);
    }
    return c;
  }
  const aCarte = (ref: string) => [...el.querySelectorAll('article.annonce')].some((a) => a.textContent?.includes(ref));
  const noms = (dans: HTMLElement) => [...dans.querySelectorAll('button, a')].map((b) => propre(b.textContent)).filter((n) => n !== '');

  function bouton(nom: string, dans: HTMLElement = el): HTMLButtonElement {
    const b = [...dans.querySelectorAll('button')].find((x) => propre(x.textContent) === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    return b;
  }
  function lien(nom: string, dans: HTMLElement = el): HTMLAnchorElement | undefined {
    return [...dans.querySelectorAll('a')].find((a) => propre(a.textContent) === nom);
  }
  async function cliquer(nom: string, dans: HTMLElement = el): Promise<void> {
    bouton(nom, dans).click();
    await stable();
  }
  const feuilleOuverte = () => el.querySelector<HTMLDialogElement>('dialog[open]');

  it('chaque annonce dit « Quartier, Ville » ; un quartier tapé attend la vérification de l’équipe', async () => {
    const tapee = annonceBailleur({ reference: 'BN-7001', ville: 'garoua', quartier: null, quartier_propose: 'Poumpoumré', quartier_status: 'propose' });
    const rattachee = annonceBailleur({ reference: 'BN-7002', ville: 'douala', quartier: 'akwa', quartier_propose: null, quartier_status: 'valide' });
    liste = vi.fn(() => of([enLigne, tapee, rattachee]));
    await creerPage();
    const articles = [...el.querySelectorAll('article.annonce')];
    const lieu = (a: Element) => a.querySelector('.lieu')?.textContent?.replace(/\s+/g, ' ').trim();
    const attente = (a: Element) => a.querySelector('.quartier-attente')?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
    expect(articles.map(lieu)).toEqual(['Melen, Yaoundé', 'Poumpoumré, Garoua', 'Akwa, Douala']);
    expect(articles.map(attente)).toEqual([null, "Quartier en attente de vérification par l'équipe", null]);
  });

  it('états et compteurs', async () => {
    await creerPage();
    expect(propre(el.querySelector('h1')?.textContent)).toBe('Mes annonces');
    expect(lien('Publier une annonce')?.getAttribute('href')).toBe('/publier');

    const c = propre(carte('BN-4821').textContent);
    expect(c).toContain('Chambre moderne');
    expect(c).toContain('En ligne');
    expect(c).toContain('12 vues');
    expect(c).toContain('3 contacts WhatsApp');
    expect(c).toContain('1 appel');
    expect(c).toContain('En ligne depuis le 20 décembre 2026.');
    expect(c).toContain('À confirmer avant le dim. 3 janv.');
    expect(lien("Voir l'annonce", carte('BN-4821'))?.getAttribute('href')).toBe('/annonce/BN-4821/chambre-moderne');
    expect(noms(carte('BN-4821'))).toEqual(["Voir l'annonce", 'Toujours libre', "C'est loué", 'Modifier', "Retirer l'annonce"]);
    expect(lien('Modifier', carte('BN-4821'))?.getAttribute('href')).toBe('/compte/annonces/BN-4821');

    const r = propre(carte('BN-4822').textContent);
    expect(r).toContain('Refusée : Photos floues.');
    expect(r).toContain('Merci de reprendre les photos.');
    expect(r).toContain('0 vues');
    expect(noms(carte('BN-4822'))).toEqual(['Modifier et renvoyer', "Retirer l'annonce"]);
    expect(lien('Modifier et renvoyer', carte('BN-4822'))?.getAttribute('href')).toBe('/compte/annonces/BN-4822');
  });

  it('chaque état a sa phrase et ses actions', async () => {
    liste.mockReturnValue(
      of([
        annonceBailleur({ reference: 'BN-4823', status: 'en_attente', published_at: null, confirm_before: null, submitted_at: '2026-12-24T10:00:00+01:00' }),
        annonceBailleur({ reference: 'BN-4824', pending: { fields: ['price_month'], since: '2026-12-23T10:00:00+01:00' } }),
        annonceBailleur({ reference: 'BN-4825', status: 'masquee', hidden_reason: 'disponibilite' }),
        annonceBailleur({ reference: 'BN-4826', status: 'louee' }),
      ]),
    );
    await creerPage();
    const attente = carte('BN-4823');
    expect(propre(attente.textContent)).toContain('En attente de relecture');
    expect(propre(attente.textContent)).toContain('Envoyée le 24 décembre 2026. Notre équipe la relit avant sa mise en ligne.');
    expect(noms(attente)).toEqual(['Modifier', "Retirer l'annonce"]);

    expect(propre(carte('BN-4824').textContent)).toContain(
      'Modifications en relecture depuis le 23 décembre 2026 : la version précédente reste en ligne.',
    );

    const masquee = carte('BN-4825');
    expect(propre(masquee.textContent)).toContain('Masquée');
    expect(propre(masquee.textContent)).toContain("Masquée : confirmez qu'elle est toujours libre pour la remettre en ligne.");
    expect(noms(masquee)).toEqual(['Toujours libre', "C'est loué", 'Modifier', "Retirer l'annonce"]);

    const louee = carte('BN-4826');
    expect(propre(louee.textContent)).toContain("Louée : elle ne s'affiche plus dans les résultats.");
    expect(noms(louee)).toEqual(['Toujours libre', 'Modifier', "Retirer l'annonce"]);
    expect(lien('Aide sur WhatsApp')).toBeUndefined();
  });

  it("Toujours libre et C'est loué", async () => {
    liste.mockReturnValue(of([enLigne]));
    action.mockImplementation((_ref, a) =>
      of(a === 'libre' ? { ...enLigne, confirm_before: '2027-01-10T09:00:00+01:00' } : { ...enLigne, status: 'louee' }),
    );
    await creerPage();
    await cliquer('Toujours libre', carte('BN-4821'));
    expect(action).toHaveBeenCalledWith('BN-4821', 'libre');
    expect(propre(carte('BN-4821').textContent)).toContain('À confirmer avant le dim. 10 janv.');
    expect(messages()).toContain("C'est noté : l'annonce est en ligne.");

    await cliquer("C'est loué", carte('BN-4821'));
    expect(action).toHaveBeenLastCalledWith('BN-4821', 'louee');
    expect(propre(carte('BN-4821').textContent)).toContain("Louée : elle ne s'affiche plus dans les résultats.");
    expect(messages()).toContain("C'est noté : l'annonce est marquée louée.");
  });

  it("masquée par l'équipe : ni Toujours libre ni C'est loué", async () => {
    liste.mockReturnValue(of([annonceBailleur({ status: 'masquee', hidden_reason: 'equipe' })]));
    await creerPage({ aide: '+237 699 00 00 00' });
    const c = carte('BN-4821');
    expect(propre(c.textContent)).toContain('Masquée par notre équipe.');
    expect(lien('Aide sur WhatsApp', c)?.getAttribute('href')).toBe('https://wa.me/237699000000');
    expect(noms(c)).toEqual(['Aide sur WhatsApp', "Retirer l'annonce"]);
  });

  it("409 masquée par l'équipe", async () => {
    action.mockImplementation(refusApi(409, 'masquee_par_equipe'));
    await creerPage();
    await cliquer('Toujours libre', carte('BN-4821'));
    expect(messages()).toContain('Votre annonce a été masquée par notre équipe.');
    // La liste est relue : l'état affiché était dépassé.
    expect(liste).toHaveBeenCalledTimes(2);

    action.mockImplementation(refusApi(409, 'action_impossible'));
    await cliquer("C'est loué", carte('BN-4821'));
    expect(messages()).toContain("Cette action n'est pas possible pour cette annonce.");
  });

  it("retirer demande d'abord", async () => {
    action.mockImplementation((ref) => of({ ...enLigne, reference: ref, status: 'retiree' }));
    await creerPage();
    await cliquer("Retirer l'annonce", carte('BN-4821'));
    const feuille = feuilleOuverte();
    expect(propre(feuille?.textContent)).toContain('Retirer cette annonce ?');
    expect(propre(feuille?.textContent)).toContain('Elle disparaîtra du site et de cette liste.');
    await cliquer('Annuler', feuille!);
    expect(action).not.toHaveBeenCalled();
    expect(feuilleOuverte()).toBeNull();

    await cliquer("Retirer l'annonce", carte('BN-4821'));
    await cliquer('Retirer', feuilleOuverte()!);
    expect(action).toHaveBeenCalledExactlyOnceWith('BN-4821', 'retirer');
    expect(aCarte('BN-4821')).toBe(false);
    expect(aCarte('BN-4822')).toBe(true);
    expect(messages()).toContain('Annonce retirée.');
    // Le bouton touché a disparu avec l'annonce : le focus revient au titre de la page.
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });

  it("session expirée pendant une action : la connexion, puis l'action rejouée", async () => {
    action.mockImplementationOnce(refusApi(401, 'non_connecte')).mockImplementationOnce(() => of(enLigne));
    await creerPage();
    await cliquer('Toujours libre', carte('BN-4821'));
    expect(expiree).toHaveBeenCalled();
    expect(propre(feuilleOuverte()?.textContent)).toContain('Connectez-vous');
    // Le numéro du compte, gardé avant que la session soit oubliée.
    expect(fixture.debugElement.query(By.directive(FormulaireConnexionFactice)).componentInstance.identifiant()).toBe('6 77 00 11 22');
    await cliquer('Connecté');
    expect(action).toHaveBeenCalledTimes(2);
    expect(action).toHaveBeenNthCalledWith(2, 'BN-4821', 'libre');
    expect(messages()).toContain("C'est noté : l'annonce est en ligne.");
  });

  it("session expirée, compte sans numéro : son email pré-remplit la connexion", async () => {
    utilisateur.set({ ...brice, phone: null, email: 'awa@exemple.cm' });
    action.mockImplementationOnce(refusApi(401, 'non_connecte')).mockImplementationOnce(() => of(enLigne));
    await creerPage();
    await cliquer('Toujours libre', carte('BN-4821'));
    expect(fixture.debugElement.query(By.directive(FormulaireConnexionFactice)).componentInstance.identifiant()).toBe('awa@exemple.cm');
    await cliquer('Connecté');
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('annonce envoyée', async () => {
    await creerPage({ envoyee: 'BN-4821' });
    expect(propre(el.querySelector('[role="status"]')?.textContent)).toBe('Annonce envoyée. Elle est en attente de relecture.');
  });

  it('sans annonce : une phrase, et le bouton pour publier', async () => {
    liste.mockReturnValue(of([]));
    await creerPage();
    expect(page()).toContain("Vous n'avez pas encore d'annonce.");
    expect(page()).not.toContain('Annonce envoyée.');
    expect(lien('Publier une annonce')).toBeDefined();
  });

  it('liste injoignable : Réessayer', async () => {
    liste.mockImplementationOnce(refusApi(0, 'reseau'));
    await creerPage();
    expect(page()).toContain("Vos annonces n'ont pas pu être chargées.");
    await cliquer('Réessayer');
    expect(liste).toHaveBeenCalledTimes(2);
    expect(aCarte('BN-4821')).toBe(true);
  });

  it('session expirée au chargement : vers la connexion, puis retour ici', async () => {
    liste.mockImplementation(refusApi(401, 'non_connecte'));
    const navigateByUrl = vi.spyOn(Router.prototype, 'navigateByUrl').mockResolvedValue(true);
    await creerPage();
    expect(expiree).toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledWith('/connexion?retour=%2Fcompte%2Fannonces');
    navigateByUrl.mockRestore();
  });
});
