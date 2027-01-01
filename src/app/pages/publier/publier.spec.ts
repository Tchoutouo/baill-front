import { HttpErrorResponse } from '@angular/common/http';
import { LOCALE_ID, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import type { MockInstance } from 'vitest';
import { BailleurApi } from '../../api/bailleur.api';
import { ErreurApi } from '../../api/erreurs';
import { AideIa, AnnonceBailleur, ChampsAnnonce, Lecture, Photo, User } from '../../api/modeles';
import { PublicationApi } from '../../api/publication.api';
import { ReferentielService } from '../../api/referentiel.service';
import { SessionService } from '../../commun/session.service';
import { MODELE_VIDE, ModeleAnnonce } from '../../regles/annonce-form';
import { CodeSms } from '../../ui/code-sms/code-sms';
import { FeuilleNumero } from '../../ui/code-sms/feuille-numero';
import { FeuilleConnexion } from '../../ui/connexion/feuille-connexion';
import { FormulaireConnexion } from '../../ui/connexion/formulaire-connexion';
import { brice, CodeSmsFactice } from '../../../testing/code-sms';
import { FormulaireConnexionFactice } from '../../../testing/connexion';
import { element, filePhotos, photoServeur } from '../../../testing/file-photos';
import { lectureFactice, publicationFactice } from '../../../testing/publication';
import { referentielFactice, VILLES } from '../../../testing/referentiel';
import { FilePhotos } from './file-photos';
import { MICRO, Micro } from './micro';
import { Publier } from './publier';

const tic = () => new Promise((r) => setTimeout(r));
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Une chambre non meublée d'un agent, complète : elle peut partir. */
const complet: ModeleAnnonce = {
  ...MODELE_VIDE,
  publisher: 'agent',
  furnished: false,
  type: 'chambre',
  quartier: 'melen',
  price_month: 25000,
  advance_months: 2,
  deposit_months: 1,
  agent_commission: 25000,
  title: 'Chambre à Melen',
  description: 'Une chambre propre et calme, près de la route principale.',
  // Le numéro confirmé de Brice, tapé autrement : il compte comme confirmé.
  whatsapp_phone: '677 00 11 22',
  consent: true,
};

const ENREGISTRE = 1766700000000;

function brouillon(etape: number, modele: ModeleAnnonce = complet, photos: Photo[] = [photoServeur('t1'), photoServeur('t2')]): void {
  localStorage.setItem('bn.brouillon', JSON.stringify({ version: 1, enregistre: ENREGISTRE, etape, modele, photos }));
}

/** Un brouillon de version 3 : la ville et le quartier tapé. */
function brouillonV3(etape: number, modele: ModeleAnnonce, photos: Photo[] = [photoServeur('t1'), photoServeur('t2')]): void {
  localStorage.setItem('bn.brouillon', JSON.stringify({ version: 3, enregistre: ENREGISTRE, etape, modele, photos, aide: null }));
}

/** Un brouillon de version 2, avec ce que l'aide a laissé. */
function brouillonAide(etape: number, modele: ModeleAnnonce, aide: object, photos: Photo[] = [photoServeur('t1'), photoServeur('t2')]): void {
  localStorage.setItem('bn.brouillon', JSON.stringify({ version: 2, enregistre: ENREGISTRE, etape, modele, photos, aide }));
}

const sansAide = { texte: '', marques: { champs: {}, equipements: {}, couverture: null, retires: [] as string[] }, alertes: [], utilisee: true };

const annonceRecue = { reference: 'BN-4821', slug: 'chambre-a-melen', status: 'en_attente' } as AnnonceBailleur;

describe('Publier', () => {
  let fixture: ComponentFixture<Publier>;
  let el: HTMLElement;
  let photos: ReturnType<typeof filePhotos>;
  let utilisateur: WritableSignal<User | null>;
  let creer: ReturnType<typeof vi.fn<(champs: ChampsAnnonce & { consent: true }) => Observable<AnnonceBailleur>>>;
  let liste: ReturnType<typeof vi.fn<() => Observable<AnnonceBailleur[]>>>;
  let expiree: ReturnType<typeof vi.fn<() => void>>;
  let navigate: MockInstance<Router['navigate']>;
  let referentiel: ReturnType<typeof referentielFactice>;
  /** Sans aide par défaut : la page part de l'étape 1, comme avant le projet 2. */
  let publication: ReturnType<typeof publicationFactice>;
  let micro: Micro | null;

  beforeEach(() => {
    // La page détruite à la fin du test précédent a pu écrire son brouillon en attente.
    localStorage.clear();
    photos = filePhotos();
    utilisateur = signal<User | null>(null);
    creer = vi.fn(() => of(annonceRecue));
    liste = vi.fn(() => of([]));
    referentiel = referentielFactice();
    expiree = vi.fn(() => utilisateur.set(null));
    publication = publicationFactice({ lecture: false, voix: false });
    micro = null;
  });

  afterEach(() => {
    localStorage.clear();
  });

  async function creerPage(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: BailleurApi, useValue: { creer, liste } },
        {
          provide: SessionService,
          useValue: { utilisateur, verifierSession: vi.fn(async () => utilisateur()), expiree, connecte: (u: User) => utilisateur.set(u) },
        },
        { provide: ReferentielService, useValue: referentiel },
        { provide: PublicationApi, useValue: publication },
        { provide: MICRO, useValue: micro },
      ],
    });
    // La file de photos est fournie par la page elle-même : overrideProvider ne l'atteint pas.
    TestBed.overrideComponent(Publier, {
      remove: { providers: [FilePhotos] },
      add: { providers: [{ provide: FilePhotos, useValue: photos }] },
    });
    TestBed.overrideComponent(FeuilleConnexion, { remove: { imports: [FormulaireConnexion] }, add: { imports: [FormulaireConnexionFactice] } });
    TestBed.overrideComponent(FeuilleNumero, { remove: { imports: [CodeSms] }, add: { imports: [CodeSmsFactice] } });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(Publier);
    el = fixture.nativeElement;
    await stable();
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const page = () => propre(el.textContent);
  const titre = () => propre(el.querySelector('h2')?.textContent);
  const feuilleOuverte = () => el.querySelector<HTMLDialogElement>('dialog[open]');
  const titreFeuille = () => propre(feuilleOuverte()?.querySelector('h2')?.textContent);
  const formulaire = () => fixture.debugElement.query(By.directive(FormulaireConnexionFactice))?.componentInstance as FormulaireConnexionFactice | undefined;
  const code = () => fixture.debugElement.query(By.directive(CodeSmsFactice))?.componentInstance as CodeSmsFactice | undefined;
  const brouillonGarde = () => JSON.parse(localStorage.getItem('bn.brouillon') ?? 'null');
  const etape = () => propre(el.querySelector('.ptop .n')?.textContent);

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  function champ(nom: string): HTMLInputElement {
    const label = [...el.querySelectorAll('label')].find((l) => propre(l.textContent) === nom);
    const c = label?.control;
    if (!c) {
      throw new Error(`Pas de champ « ${nom} »`);
    }
    return c as HTMLInputElement;
  }
  const aChamp = (nom: string) => [...el.querySelectorAll('label')].some((l) => propre(l.textContent) === nom);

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
  async function choisir(nom: string): Promise<void> {
    champ(nom).click();
    await stable();
  }
  async function saisir(nom: string, valeur: string): Promise<void> {
    const c = champ(nom);
    c.value = valeur;
    c.dispatchEvent(new Event('input'));
    c.dispatchEvent(new Event('blur'));
    await stable();
  }
  async function prendreQuartier(nom: string): Promise<void> {
    const option = [...el.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => propre(o.textContent) === nom);
    if (!option) {
      throw new Error(`Pas de quartier « ${nom} »`);
    }
    option.click();
    await stable();
  }
  /** Le message relié au champ par aria-describedby. */
  function messageDe(nom: string): string {
    const ids = champ(nom).getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map((id) => propre(el.querySelector(`[id="${id}"]`)?.textContent)).join(' ');
  }

  async function remplirEtape1(type = 'Studio', nomQuartier = 'Bastos'): Promise<void> {
    await choisir('Le propriétaire');
    await choisir('Oui, meublé');
    await choisir('Au mois');
    await choisir(type);
    await prendreQuartier(nomQuartier);
  }

  it("reste sur l'étape avec un champ manquant", async () => {
    await creerPage();
    expect(etape()).toBe('Étape 1 sur 5');
    expect(page()).toContain('Le logement');
    await choisir('Le propriétaire');
    await choisir('Oui, meublé');
    await choisir('À la nuit');
    await prendreQuartier('Bastos');
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 1 sur 5');
    expect(page()).toContain('Choisissez le type de logement.');
    expect(document.activeElement).toBe(champ('Chambre'));
    await choisir('Chambre');
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 2 sur 5');
    expect(page()).toContain('Les photos');
  });

  it('quartier manquant : le message entre le champ et la liste, pas caché sous la liste', async () => {
    await creerPage();
    await cliquer('Continuer');
    expect(messageDe('Quartier')).toBe('Choisissez le quartier dans la liste, ou tapez son nom.');
    const message = el.querySelector('#pub-erreur-quartier');
    expect(message?.previousElementSibling).toBe(champ('Quartier'));
    expect(message?.nextElementSibling?.getAttribute('role')).toBe('listbox');
  });

  it('non meublé : pas de prix à la nuit', async () => {
    await creerPage();
    await choisir('Un agent');
    await choisir('Non');
    expect(page()).not.toContain('Vous le louez');
    await choisir('Chambre');
    await prendreQuartier('Melen');
    await cliquer('Continuer');
    photos.elements.set([element('t1')]);
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 3 sur 5');
    expect(aChamp('Loyer par mois (FCFA)')).toBe(true);
    expect(aChamp('Votre commission (FCFA)')).toBe(true);
    expect(aChamp('Prix par nuit (FCFA)')).toBe(false);
  });

  it('étape 2 : au moins une photo', async () => {
    brouillon(2, complet, []);
    await creerPage();
    expect(etape()).toBe('Étape 2 sur 5');
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 2 sur 5');
    expect(page()).toContain('Ajoutez au moins une photo.');
    // Les envois peuvent courir pendant qu'on continue.
    photos.elements.set([element('t1', 'envoi')]);
    await stable();
    expect(page()).not.toContain('Ajoutez au moins une photo.');
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 3 sur 5');
  });

  it("le titre suit le type et le quartier tant qu'il n'est pas modifié", async () => {
    photos.elements.set([element('t1')]);
    await creerPage();
    await remplirEtape1('Studio', 'Bastos');
    await cliquer('Continuer');
    await cliquer('Continuer');
    await saisir('Loyer par mois (FCFA)', '50000');
    await saisir('Avance (en mois)', '1');
    await saisir('Caution (en mois)', '1');
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 4 sur 5');
    expect(champ('Titre').value).toBe('Studio meublé à Bastos');

    for (let i = 0; i < 3; i++) {
      await cliquer('Retour');
    }
    expect(etape()).toBe('Étape 1 sur 5');
    await choisir('Chambre');
    await prendreQuartier('Melen');
    for (let i = 0; i < 3; i++) {
      await cliquer('Continuer');
    }
    expect(champ('Titre').value).toBe('Chambre meublée à Melen');

    await saisir('Titre', 'Ma chambre près du marché');
    for (let i = 0; i < 3; i++) {
      await cliquer('Retour');
    }
    await choisir('Maison');
    for (let i = 0; i < 3; i++) {
      await cliquer('Continuer');
    }
    expect(champ('Titre').value).toBe('Ma chambre près du marché');
  });

  it('le total se calcule en direct', async () => {
    brouillon(3, { ...complet, price_month: null, advance_months: null, deposit_months: null, agent_commission: null });
    await creerPage();
    expect(etape()).toBe('Étape 3 sur 5');
    await saisir('Loyer par mois (FCFA)', '25000');
    await saisir('Avance (en mois)', '2');
    await saisir('Caution (en mois)', '1');
    await saisir('Votre commission (FCFA)', '25000');
    expect(page()).toContain("Les visiteurs verront : 25 000 FCFA par mois, et 100 000 FCFA à verser à l'entrée.");
    await cliquer('Caution (en mois) : un mois de plus');
    expect(champ('Caution (en mois)').value).toBe('2');
    expect(page()).toContain("Les visiteurs verront : 25 000 FCFA par mois, et 125 000 FCFA à verser à l'entrée.");
    // Bornés comme les règles : 0 à 12 mois de caution.
    await saisir('Caution (en mois)', '12');
    await cliquer('Caution (en mois) : un mois de plus');
    expect(champ('Caution (en mois)').value).toBe('12');
    await saisir('Avance (en mois)', '0');
    await cliquer('Avance (en mois) : un mois de moins');
    expect(champ('Avance (en mois)').value).toBe('0');
  });

  it('à la nuit : le prix par nuit en direct', async () => {
    brouillon(3, { ...complet, publisher: 'proprietaire', furnished: true, location: 'nuit', agent_commission: null });
    await creerPage();
    expect(aChamp('Loyer par mois (FCFA)')).toBe(false);
    await saisir('Prix par nuit (FCFA)', '15000');
    expect(page()).toContain('Les visiteurs verront : 15 000 FCFA par nuit.');
    await saisir('Prix à la semaine (facultatif)', '200000');
    await cliquer('Continuer');
    expect(etape()).toBe('Étape 3 sur 5');
    expect(messageDe('Prix à la semaine (facultatif)')).toContain(
      "Le prix à la semaine doit être entre le prix d'une nuit et celui de 7 nuits.",
    );
    expect(document.activeElement).toBe(champ('Prix à la semaine (facultatif)'));
  });

  it("l'envoi attend les photos", async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2', 'envoi')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    const envoi = bouton('Envoi des photos… (1 sur 2)');
    expect(envoi.getAttribute('aria-disabled')).toBe('true');
    expect(creer).not.toHaveBeenCalled();
    envoi.click();
    await stable();
    expect(creer).not.toHaveBeenCalled();
    photos.elements.set([element('t1'), element('t2')]);
    await stable();
    expect(creer).toHaveBeenCalledTimes(1);
    expect(creer.mock.calls[0][0]).toMatchObject({ photos: ['t1', 't2'], whatsapp_phone: '+237677001122', consent: true });
  });

  it('photo en échec : rien ne part', async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2', 'echec')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(page()).toContain("Une photo n'a pas pu être envoyée : réessayez-la ou retirez-la.");
    expect(creer).not.toHaveBeenCalled();
    await cliquer('Revoir les photos');
    expect(etape()).toBe('Étape 2 sur 5');
  });

  it("une photo qui échoue pendant l'attente : rien ne part", async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2', 'envoi')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    photos.elements.set([element('t1'), element('t2', 'echec')]);
    await stable();
    expect(page()).toContain("Une photo n'a pas pu être envoyée : réessayez-la ou retirez-la.");
    expect(bouton("Envoyer l'annonce").getAttribute('aria-disabled')).toBeNull();
    expect(creer).not.toHaveBeenCalled();
  });

  it('sans session : la feuille propose de créer un compte, avec le numéro WhatsApp de l\'annonce', async () => {
    brouillon(5);
    photos.elements.set([element('t1'), element('t2')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(titreFeuille()).toBe('Créez votre compte');
    expect(formulaire()?.mode()).toBe('inscription');
    expect(formulaire()?.identifiant()).toBe('6 77 00 11 22');
    expect(creer).not.toHaveBeenCalled();
  });

  it("numéro déjà confirmé : une fois le compte ouvert, l'annonce part sans feuille du numéro", async () => {
    brouillon(5);
    photos.elements.set([element('t1'), element('t2')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    await cliquer('Connecté');
    expect(code()).toBeUndefined();
    expect(creer).toHaveBeenCalledTimes(1);
    expect(creer.mock.calls[0][0]).toMatchObject({ whatsapp_phone: '+237677001122' });
    expect(feuilleOuverte()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces'], { queryParams: { envoyee: 'BN-4821' } });
  });

  it('à Garoua, un quartier tapé : le titre proposé le dit, et l’annonce part avec la ville et le nom tapé', async () => {
    brouillonV3(5, { ...complet, ville: 'garoua', quartier: null, quartier_propose: '  Poumpoumré ', title: '' });
    referentiel.villes.set([...VILLES, { ...VILLES[0], slug: 'garoua', name: 'Garoua', listings: 0 }]);
    photos.elements.set([element('t1'), element('t2')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    await cliquer('Connecté');
    expect(creer).toHaveBeenCalledTimes(1);
    expect(creer.mock.calls[0][0]).toMatchObject({ ville: 'garoua', quartier: null, quartier_propose: 'Poumpoumré', title: 'Chambre à Poumpoumré' });
  });

  it("numéro pas confirmé : la feuille du numéro, puis l'annonce part", async () => {
    brouillon(5, { ...complet, whatsapp_phone: '6 99 12 34 56' });
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(titreFeuille()).toBe('Confirmez votre numéro WhatsApp');
    expect(code()?.telephone()).toBe('+237699123456');
    expect(creer).not.toHaveBeenCalled();
    await cliquer('Code bon');
    expect(creer).toHaveBeenCalledTimes(1);
    expect(creer.mock.calls[0][0]).toMatchObject({ whatsapp_phone: '+237699123456' });
    expect(feuilleOuverte()).toBeNull();
  });

  it("feuille du numéro fermée : rien n'est envoyé, le formulaire et les photos restent", async () => {
    brouillon(5, { ...complet, whatsapp_phone: '6 99 12 34 56' });
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    feuilleOuverte()?.close();
    await stable();
    expect(creer).not.toHaveBeenCalled();
    expect(etape()).toBe('Étape 5 sur 5');
    expect(champ('Numéro WhatsApp').value).toBe('6 99 12 34 56');
    expect(photos.tokens()).toEqual(['t1', 't2']);
    expect(bouton("Envoyer l'annonce").getAttribute('aria-disabled')).toBeNull();
    // Renvoyer redemande la confirmation.
    await cliquer("Envoyer l'annonce");
    expect(titreFeuille()).toBe('Confirmez votre numéro WhatsApp');
  });

  it("feuille de connexion fermée : rien n'est envoyé, le formulaire, les photos et le brouillon restent", async () => {
    brouillon(5);
    photos.elements.set([element('t1'), element('t2')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    feuilleOuverte()?.close();
    await stable();
    expect(creer).not.toHaveBeenCalled();
    expect(code()).toBeUndefined();
    expect(etape()).toBe('Étape 5 sur 5');
    expect(champ('Numéro WhatsApp').value).toBe('677 00 11 22');
    expect(photos.tokens()).toEqual(['t1', 't2']);
    expect(brouillonGarde()).toMatchObject({ etape: 5, modele: { title: 'Chambre à Melen', whatsapp_phone: '677 00 11 22' } });
    expect(bouton("Envoyer l'annonce").getAttribute('aria-disabled')).toBeNull();
    await cliquer("Envoyer l'annonce");
    expect(titreFeuille()).toBe('Créez votre compte');
  });

  it('422 numero_non_confirme : la feuille du numéro de la réponse, puis les mêmes champs', async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    const message = "Confirmez ce numéro WhatsApp par SMS avant de l'utiliser.";
    creer
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: { code: 'numero_non_confirme', message, errors: { whatsapp_phone: [message] }, phone: '+237677001122' },
            }),
        ),
      )
      .mockReturnValueOnce(of(annonceRecue));
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(creer).toHaveBeenCalledTimes(1);
    expect(titreFeuille()).toBe('Confirmez votre numéro WhatsApp');
    expect(code()?.telephone()).toBe('+237677001122');
    // Pas de message sous le champ : la feuille dit quoi faire.
    expect(page()).not.toContain(message);
    await cliquer('Code bon');
    expect(creer).toHaveBeenCalledTimes(2);
    expect(creer.mock.calls[1][0]).toEqual(creer.mock.calls[0][0]);
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces'], { queryParams: { envoyee: 'BN-4821' } });
  });

  it("401 pendant l'envoi : la connexion avec le numéro du compte, puis les mêmes champs", async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    creer
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401, error: { message: 'Unauthenticated.' } })))
      .mockReturnValueOnce(of(annonceRecue));
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(expiree).toHaveBeenCalled();
    expect(titreFeuille()).toBe('Connectez-vous');
    expect(formulaire()?.mode()).toBe('connexion');
    expect(formulaire()?.identifiant()).toBe('6 77 00 11 22');
    expect(creer).toHaveBeenCalledTimes(1);
    await cliquer('Connecté');
    expect(creer).toHaveBeenCalledTimes(2);
    expect(creer.mock.calls[1][0]).toEqual(creer.mock.calls[0][0]);
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces'], { queryParams: { envoyee: 'BN-4821' } });
    // Plus rien n'est écrit après l'envoi, même quand une photo finit son traitement sur le serveur.
    photos.elements.set([element('t1'), { ...element('t2'), photo: { ...photoServeur('t2'), color: '#203040' } }]);
    await pause(600);
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
    fixture.destroy();
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
  });

  it('erreur du serveur sur un champ : retour à son étape', async () => {
    brouillon(5, { ...complet, publisher: 'proprietaire', furnished: true, location: 'nuit', agent_commission: null, price_night: 15000, price_week: 90000 });
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    creer.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { message: 'Données invalides.', errors: { price_week: ['Prix à la semaine trop élevé.'] } },
          }),
      ),
    );
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(etape()).toBe('Étape 3 sur 5');
    expect(messageDe('Prix à la semaine (facultatif)')).toContain('Prix à la semaine trop élevé.');
    expect(document.activeElement).toBe(champ('Prix à la semaine (facultatif)'));
    // Le message s'en va dès que le champ change.
    await saisir('Prix à la semaine (facultatif)', '80000');
    expect(page()).not.toContain('Prix à la semaine trop élevé.');
  });

  it('photos introuvables : retour aux photos', async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    creer.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { code: 'photos_introuvables', message: 'Certaines photos sont introuvables : envoyez-les de nouveau.', tokens: ['t1'] },
          }),
      ),
    );
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(photos.marquerDisparues).toHaveBeenCalledWith(['t1']);
    expect(etape()).toBe('Étape 2 sur 5');
  });

  it("photos déjà à une annonce du bailleur : l'envoi d'avant avait abouti sans que sa réponse arrive, on la montre sans en créer une autre", async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    creer.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { code: 'photos_introuvables', message: 'Certaines photos sont introuvables : envoyez-les de nouveau.', tokens: ['t1', 't2'] },
          }),
      ),
    );
    liste.mockReturnValueOnce(of([{ ...annonceRecue, reference: 'BN-4822', photos: [photoServeur('t1'), photoServeur('t2')] }]));
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(navigate).toHaveBeenCalledWith(['/compte/annonces'], { queryParams: { envoyee: 'BN-4822' } });
    expect(photos.marquerDisparues).not.toHaveBeenCalled();
    expect(creer).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
  });

  it('rechargement : le brouillon revient', async () => {
    brouillon(3);
    await creerPage();
    expect(etape()).toBe('Étape 3 sur 5');
    expect(photos.restaurer).toHaveBeenCalledWith([photoServeur('t1'), photoServeur('t2')], ENREGISTRE);
    expect(page()).toContain('Votre brouillon a été retrouvé.');
    expect(champ('Loyer par mois (FCFA)').value).toBe('25000');
  });

  it('Recommencer efface tout', async () => {
    brouillon(3);
    await creerPage();
    await cliquer('Recommencer');
    expect(etape()).toBe('Étape 1 sur 5');
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
    expect(photos.restaurer).toHaveBeenLastCalledWith([], expect.any(Number));
    expect(page()).not.toContain('Votre brouillon a été retrouvé.');
    expect(champ('Le propriétaire').checked).toBe(false);
    await pause(600);
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
  });

  it("le brouillon s'écrit après une pause, avec l'étape et les photos envoyées", async () => {
    await creerPage();
    await choisir('Un agent');
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
    photos.elements.set([element('t1'), element('t2', 'envoi')]);
    await pause(600);
    const b = JSON.parse(localStorage.getItem('bn.brouillon') ?? 'null');
    expect(b).toMatchObject({ version: 3, etape: 1, modele: { publisher: 'agent', ville: 'yaounde' }, photos: [photoServeur('t1')] });
    expect(page()).toContain('Brouillon gardé sur ce téléphone');
  });

  it('la ville retenue (Douala) préremplit le formulaire, sans faire un brouillon tant que rien n’est saisi', async () => {
    localStorage.setItem('bn.ville', JSON.stringify('douala'));
    await creerPage();
    await pause(600);
    expect(localStorage.getItem('bn.brouillon')).toBeNull();
    await choisir('Un agent');
    await pause(600);
    expect(JSON.parse(localStorage.getItem('bn.brouillon') ?? 'null')).toMatchObject({ modele: { publisher: 'agent', ville: 'douala' } });
  });

  it('une ville gardée que la liste ne connaît plus (fermée depuis) revient à Yaoundé une fois la liste venue', async () => {
    localStorage.setItem('bn.ville', JSON.stringify('libreville'));
    referentiel.villes.set([]);
    await creerPage();
    referentiel.villes.set(VILLES);
    await stable();
    await choisir('Un agent');
    await pause(600);
    expect(JSON.parse(localStorage.getItem('bn.brouillon') ?? 'null')).toMatchObject({ modele: { publisher: 'agent', ville: 'yaounde' } });
  });

  it("coupure à l'envoi : rien n'est perdu", async () => {
    brouillon(5);
    utilisateur.set(brice);
    photos.elements.set([element('t1'), element('t2')]);
    creer.mockReturnValueOnce(throwError(() => new ErreurApi(0, 'reseau', "L'API est injoignable.")));
    await creerPage();
    // Tapé juste avant d'envoyer : le brouillon le garde sans attendre la pause.
    await saisir('Numéro pour les appels (facultatif)', '6 55 44 33 22');
    await cliquer("Envoyer l'annonce");
    expect(page()).toContain("L'annonce n'a pas pu être envoyée. Vérifiez votre connexion : rien n'est perdu, réessayez.");
    expect(JSON.parse(localStorage.getItem('bn.brouillon') ?? 'null')).toMatchObject({
      etape: 5,
      modele: { title: 'Chambre à Melen', call_phone: '6 55 44 33 22' },
    });
    expect(navigate).not.toHaveBeenCalled();
    await cliquer("Envoyer l'annonce");
    expect(creer).toHaveBeenCalledTimes(2);
  });

  it('envoi avec une étape incomplète : retour à cette étape, sur le champ', async () => {
    brouillon(5, { ...complet, price_month: null });
    utilisateur.set(brice);
    photos.elements.set([element('t1')]);
    await creerPage();
    await cliquer("Envoyer l'annonce");
    expect(creer).not.toHaveBeenCalled();
    expect(etape()).toBe('Étape 3 sur 5');
    expect(messageDe('Loyer par mois (FCFA)')).toBe('Indiquez le loyer par mois.');
    expect(document.activeElement).toBe(champ('Loyer par mois (FCFA)'));
  });

  it("contact : un numéro effacé par la personne n'est pas remplacé par celui du compte", async () => {
    brouillon(5, { ...complet, call_phone: '' });
    await creerPage();
    await saisir('Numéro pour les appels (facultatif)', '');
    // La session arrive après coup (vérifiée au démarrage de l'application).
    utilisateur.set(brice);
    await stable();
    expect(champ('Numéro pour les appels (facultatif)').value).toBe('');
    expect(champ('Numéro WhatsApp').value).toBe('677 00 11 22');
  });

  it('quartier : recherche sans accents, flèches et Entrée', async () => {
    await creerPage();
    const recherche = champ('Quartier');
    expect(recherche.getAttribute('placeholder')).toBe('Chercher un quartier');
    recherche.value = 'etoa';
    recherche.dispatchEvent(new Event('input'));
    await stable();
    const liste = `[id="${recherche.getAttribute('aria-controls')}"]`;
    const options = () => [...el.querySelectorAll<HTMLElement>(`${liste} [role="option"]`)].map((o) => propre(o.textContent));
    expect(options()).toEqual(['Étoa-Méki', "Mon quartier n'est pas dans la liste"]);
    recherche.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await stable();
    const entree = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    recherche.dispatchEvent(entree);
    await stable();
    expect(entree.defaultPrevented).toBe(true);
    const choisie = el.querySelector(`${liste} [role="option"][aria-selected="true"]`);
    expect(propre(choisie?.textContent)).toBe('Étoa-Méki');
    expect(recherche.value).toBe('Étoa-Méki');
  });

  it("la liste des quartiers n'a pas pu venir : on le dit, avec « Réessayer », au lieu de « Vérifiez l'orthographe »", async () => {
    referentiel.quartiers.set([]);
    referentiel.erreur.set(true);
    await creerPage();
    expect(page()).toContain("La liste des quartiers n'a pas pu se charger.");
    expect(page()).not.toContain("Vérifiez l'orthographe");
    await cliquer('Réessayer');
    expect(referentiel.rechargerQuartiers).toHaveBeenCalledTimes(1);
  });

  it('détails : une liste des quartiers en panne ne fait pas dire que les équipements manquent', async () => {
    brouillon(4);
    referentiel.equipements.set([]);
    referentiel.erreur.set(true);
    await creerPage();
    expect(page()).toContain('Équipements');
    expect(page()).not.toContain("La liste des équipements n'a pas pu être chargée.");
  });

  it('détails : la liste des équipements en panne, on le dit', async () => {
    brouillon(4);
    referentiel.equipements.set([]);
    referentiel.erreurEquipements.set(true);
    await creerPage();
    expect(page()).toContain("La liste des équipements n'a pas pu être chargée.");
  });

  it("liste des quartiers encore en route : pas de « Vérifiez l'orthographe »", async () => {
    referentiel.quartiers.set([]);
    await creerPage();
    expect(page()).not.toContain("Vérifiez l'orthographe");
    expect(page()).not.toContain("La liste des quartiers n'a pas pu se charger.");
  });

  it("contact : le numéro du compte est proposé, et l'aperçu montre la carte", async () => {
    brouillon(5, { ...complet, whatsapp_phone: '', call_phone: '' });
    utilisateur.set(brice);
    await creerPage();
    expect(champ('Numéro WhatsApp').value).toBe('6 77 00 11 22');
    expect(champ('Numéro pour les appels (facultatif)').value).toBe('6 77 00 11 22');
    const apercu = el.querySelector('bn-carte-annonce');
    expect(propre(apercu?.textContent)).toContain('Chambre à Melen');
    expect(propre(apercu?.textContent)).toContain('100 000 FCFA');
    expect(page()).toContain('Notre équipe relit chaque annonce avant sa mise en ligne. Vous recevrez un SMS.');
  });

  describe('les marques « À vérifier »', () => {
    const groupe = (legende: string) =>
      propre([...el.querySelectorAll('fieldset')].find((f) => propre(f.querySelector('legend')?.textContent).startsWith(legende))?.textContent);
    const puce = (nom: string) => [...el.querySelectorAll<HTMLLabelElement>('label.puce')].find((l) => propre(l.textContent).startsWith(nom));
    const studio: ModeleAnnonce = { ...MODELE_VIDE, equipments: [], type: 'studio' };

    it('un champ marqué porte « À vérifier »', async () => {
      brouillonAide(1, studio, { ...sansAide, marques: { ...sansAide.marques, champs: { type: 'propose' } } });
      await creerPage();
      expect(groupe('Type de logement')).toContain('À vérifier');
      expect(groupe('Type de logement')).toContain("proposé par l'aide");
      expect(groupe('Vous êtes')).not.toContain('À vérifier');
    });

    it('modifier le champ retire la marque', async () => {
      brouillonAide(1, studio, { ...sansAide, marques: { ...sansAide.marques, champs: { type: 'propose' } } });
      await creerPage();
      expect(groupe('Type de logement')).toContain('À vérifier');
      await choisir('Chambre');
      expect(groupe('Type de logement')).not.toContain('À vérifier');
    });

    it("Continuer retire les marques de l'étape", async () => {
      brouillonAide(1, complet, { ...sansAide, marques: { ...sansAide.marques, champs: { type: 'dit', quartier: 'dit', price_month: 'dit' } } });
      await creerPage();
      expect(page()).toContain('À vérifier');
      await cliquer('Continuer');
      expect(etape()).toBe('Étape 2 sur 5');
      await cliquer('Retour');
      expect(etape()).toBe('Étape 1 sur 5');
      expect(page()).not.toContain('À vérifier');
      await cliquer('Continuer');
      photos.elements.set([element('t1')]);
      await cliquer('Continuer');
      expect(etape()).toBe('Étape 3 sur 5');
      expect(page()).toContain('À vérifier');
    });

    it('un équipement marqué', async () => {
      brouillonAide(4, { ...complet, equipments: ['forage'] }, { ...sansAide, marques: { ...sansAide.marques, equipements: { forage: 'dit' } } });
      await creerPage();
      expect(propre(puce('Forage')?.textContent)).toContain('À vérifier');
      expect(propre(puce('Forage')?.textContent)).toContain('lu dans votre message');
      puce('Forage')?.querySelector('input')?.click();
      await stable();
      puce('Forage')?.querySelector('input')?.click();
      await stable();
      expect(propre(puce('Forage')?.textContent)).not.toContain('À vérifier');
    });

    it('les marques survivent au rechargement', async () => {
      brouillonAide(1, studio, { ...sansAide, marques: { ...sansAide.marques, champs: { type: 'propose' } } });
      await creerPage();
      await saisir('Repère (facultatif)', 'Près du lycée');
      await pause(600);
      expect(brouillonGarde().aide.marques.champs).toEqual({ type: 'propose' });
      expect(brouillonGarde().aide.utilisee).toBe(true);
    });
  });

  describe('les photos signalées', () => {
    const MESSAGE = "On voit peut-être un numéro de maison. L'adresse exacte ne doit pas apparaître.";
    const aide = {
      ...sansAide,
      marques: { ...sansAide.marques, couverture: 't1' },
      alertes: [{ photo: 't2', motif: 'numero_maison' }],
    };
    const vignettes = () => [...el.querySelectorAll<HTMLElement>('.pgrid li.tile')];
    const alertes = () => propre(el.querySelector('.signalees')?.textContent);

    async function etape2(): Promise<void> {
      brouillonAide(2, complet, aide);
      photos.elements.set([element('t1'), element('t2')]);
      photos.retirer.mockImplementation((id: string) => photos.elements.update((l) => l.filter((e) => e.id !== id)));
      photos.mettreEnPremier.mockImplementation((id: string) =>
        photos.elements.update((l) => [...l.filter((e) => e.id === id), ...l.filter((e) => e.id !== id)]),
      );
      await creerPage();
    }

    it('une photo signalée porte son message', async () => {
      await etape2();
      expect(alertes()).toContain(`Photo 2 : ${MESSAGE}`);
      expect(vignettes()[1].querySelector('.signal')).not.toBeNull();
      expect(vignettes()[0].querySelector('.signal')).toBeNull();
      const boutons = [...(el.querySelector('.signalees')?.querySelectorAll('button') ?? [])].map((b) => propre(b.textContent));
      expect(boutons).toEqual(['Retirer', 'Garder']);
    });

    it('Garder retire le message et garde la photo', async () => {
      await etape2();
      bouton('Garder').click();
      await stable();
      expect(alertes()).toBe('');
      expect(vignettes()).toHaveLength(2);
    });

    it('une photo gardée ne revient pas signalée à la relance', async () => {
      publication = publicationFactice();
      await etape2();
      bouton('Garder').click();
      await stable();
      await cliquer('Retour');
      await cliquer('Retour');
      expect(titre()).toBe('Publiez en 2 minutes');
      publication.lire.mockReturnValue(of(lectureFactice({ alertes: [{ photo: 't2', motif: 'numero_maison' }] })));
      await cliquer('Remplir mon annonce');
      await cliquer('Continuer');
      expect(etape()).toBe('Étape 2 sur 5');
      expect(alertes()).toBe('');
      await pause(600);
      expect(brouillonGarde().aide.gardees).toEqual(['t2']);
    });

    it('Retirer retire la photo', async () => {
      await etape2();
      const retirer = [...(el.querySelector('.signalees')?.querySelectorAll('button') ?? [])].find((b) => propre(b.textContent) === 'Retirer');
      retirer?.click();
      await stable();
      expect(vignettes()).toHaveLength(1);
      expect(alertes()).toBe('');
      expect(photos.retirer).toHaveBeenCalledWith('id-t2');
    });

    it('la couverture proposée porte « À vérifier »', async () => {
      await etape2();
      expect(propre(vignettes()[0].textContent)).toContain('À vérifier');
      expect(propre(vignettes()[0].textContent)).toContain("proposé par l'aide");
      await cliquer('Mettre en premier');
      expect(page()).not.toContain('À vérifier');
    });

    it("Continuer depuis l'étape 2 retire la marque de couverture", async () => {
      await etape2();
      expect(propre(vignettes()[0].textContent)).toContain('À vérifier');
      await cliquer('Continuer');
      expect(etape()).toBe('Étape 3 sur 5');
      await cliquer('Retour');
      expect(etape()).toBe('Étape 2 sur 5');
      expect(propre(vignettes()[0].textContent)).not.toContain('À vérifier');
    });
  });

  describe("l'écran d'aide", () => {
    const remplir = () => bouton('Remplir mon annonce');
    const texte = () => el.querySelector<HTMLTextAreaElement>('textarea')!;
    async function taper(valeur: string): Promise<void> {
      texte().value = valeur;
      texte().dispatchEvent(new Event('input'));
      await stable();
    }

    it("sans brouillon, avec l'aide : l'écran d'aide", async () => {
      publication = publicationFactice();
      micro = { ouvrir: vi.fn() };
      await creerPage();
      expect(titre()).toBe('Publiez en 2 minutes');
      expect(etape()).toBe('');
      expect(el.querySelector('.prog')).toBeNull();
      expect(el.querySelector('.pbar')).toBeNull();
      expect(page()).toContain("Vos photos et votre message sont lus par un service d'IA pour remplir l'annonce.");
      expect(page()).toContain('Exemple : Studio meublé à Bastos, 25 000 la nuit, climatisé, avec gardien.');
      expect(texte().getAttribute('maxlength')).toBe('1000');
      expect(champ('ou écrivez')).toBe(texte());
    });

    it("sans l'aide : l'étape 1 comme avant", async () => {
      publication = publicationFactice({ lecture: false });
      await creerPage();
      expect(etape()).toBe('Étape 1 sur 5');
      expect(page()).not.toContain('Publiez en 2 minutes');
    });

    it('en attendant la réponse : « Un instant… »', async () => {
      publication = publicationFactice();
      const reponse = new Subject<AideIa>();
      publication.aide.mockReturnValue(reponse);
      await creerPage();
      expect(page()).toContain('Un instant…');
      expect(etape()).toBe('');
      reponse.next({ lecture: true, voix: false, whatsapp: null });
      await stable();
      expect(titre()).toBe('Publiez en 2 minutes');
    });

    it("un brouillon à l'étape 3 s'ouvre à l'étape 3 sans attendre", async () => {
      publication = publicationFactice();
      publication.aide.mockReturnValue(new Subject<AideIa>());
      brouillon(3);
      await creerPage();
      expect(etape()).toBe('Étape 3 sur 5');
    });

    it("un brouillon à l'étape 0 et l'aide devenue indisponible : étape 1", async () => {
      brouillonAide(0, { ...MODELE_VIDE, equipments: [] }, { ...sansAide, texte: 'Studio', utilisee: false });
      publication = publicationFactice({ lecture: false });
      await creerPage();
      expect(etape()).toBe('Étape 1 sur 5');
    });

    it('un brouillon à l\'étape 0 rouvre l\'écran d\'aide avec son texte', async () => {
      brouillonAide(0, { ...MODELE_VIDE, equipments: [] }, { ...sansAide, texte: 'Studio à Bastos', utilisee: false });
      publication = publicationFactice();
      await creerPage();
      expect(titre()).toBe('Publiez en 2 minutes');
      expect(texte().value).toBe('Studio à Bastos');
    });

    it('Remplir mon annonce', async () => {
      publication = publicationFactice();
      await creerPage();
      expect(remplir().disabled).toBe(true);
      await taper('Studio');
      expect(remplir().disabled).toBe(false);
      await taper('   ');
      expect(remplir().disabled).toBe(true);
      photos.elements.set([element('t1')]);
      await stable();
      expect(remplir().disabled).toBe(false);
    });

    it("Remplir moi-même mène à l'étape 1, Retour revient à l'écran d'aide, puis à l'accueil", async () => {
      publication = publicationFactice();
      await creerPage();
      const accueil = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await cliquer('Remplir moi-même');
      expect(etape()).toBe('Étape 1 sur 5');
      expect(page()).not.toContain("L'aide n'a pas pu lire vos photos.");
      await cliquer('Retour');
      expect(titre()).toBe('Publiez en 2 minutes');
      expect(accueil).not.toHaveBeenCalled();
      await cliquer('Retour');
      expect(accueil).toHaveBeenCalledWith('/');
    });

    it("sans l'aide, Retour à l'étape 1 mène à l'accueil", async () => {
      await creerPage();
      const accueil = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await cliquer('Retour');
      expect(accueil).toHaveBeenCalledWith('/');
    });

    it('le bouton de note vocale suit le micro et la disponibilité de la voix', async () => {
      const unMicro: Micro = { ouvrir: vi.fn() };
      publication = publicationFactice({ voix: true });
      micro = unMicro;
      await creerPage();
      expect(page()).toContain('Décrire à voix haute');
    });

    it('sans micro, pas de bouton de note vocale', async () => {
      publication = publicationFactice({ voix: true });
      await creerPage();
      expect(page()).not.toContain('Décrire à voix haute');
      // « ou écrivez » sans autre choix avant lui ne se comprend pas.
      expect(champ('Décrivez votre logement')).toBe(texte());
    });

    it('après un format refusé, le bouton part et le libellé redevient « Décrivez votre logement »', async () => {
      const prise = { arreter: vi.fn(async () => new Blob(['son'], { type: 'audio/ogg' })), annuler: vi.fn() };
      micro = { ouvrir: vi.fn(async () => prise) };
      publication = publicationFactice({ voix: true });
      publication.transcrire.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 422, error: { code: 'format_note', message: 'Format' } })),
      );
      await creerPage();
      expect(champ('ou écrivez')).toBe(texte());
      await cliquer('Décrire à voix haute');
      await cliquer("Arrêter l'enregistrement");
      expect(page()).not.toContain('Décrire à voix haute');
      expect(champ('Décrivez votre logement')).toBe(texte());
    });

    it("« Remplir mon annonce » attend le texte d'une note vocale en cours de transcription", async () => {
      const prise = { arreter: vi.fn(async () => new Blob(['son'], { type: 'audio/webm' })), annuler: vi.fn() };
      micro = { ouvrir: vi.fn(async () => prise) };
      publication = publicationFactice({ voix: true });
      const reponse = new Subject<string>();
      publication.transcrire.mockReturnValue(reponse);
      photos.elements.set([element('t1')]);
      await creerPage();
      await cliquer('Décrire à voix haute');
      await cliquer("Arrêter l'enregistrement");
      expect(bouton('Remplir mon annonce').disabled).toBe(true);
      reponse.next('Studio meublé à Bastos');
      reponse.complete();
      await stable();
      expect(texte().value).toBe('Studio meublé à Bastos');
      expect(bouton('Remplir mon annonce').disabled).toBe(false);
    });

    it('avec voix: false, pas de bouton de note vocale', async () => {
      publication = publicationFactice({ voix: false });
      micro = { ouvrir: vi.fn() };
      await creerPage();
      expect(page()).not.toContain('Décrire à voix haute');
    });

    it("le brouillon garde l'étape 0 et le texte", async () => {
      publication = publicationFactice();
      await creerPage();
      await taper('Studio meublé à Bastos');
      await pause(600);
      expect(brouillonGarde()).toMatchObject({ version: 3, etape: 0, aide: { texte: 'Studio meublé à Bastos' } });
    });

    it("Recommencer vide le texte et revient à l'écran d'aide", async () => {
      brouillonAide(2, complet, { ...sansAide, texte: 'Studio', utilisee: true });
      publication = publicationFactice();
      await creerPage();
      await cliquer('Recommencer');
      expect(titre()).toBe('Publiez en 2 minutes');
      expect(texte().value).toBe('');
    });
  });

  describe('Remplir mon annonce', () => {
    const MESSAGE = 'Studio meublé à Bastos, 25 000 la nuit';
    const ECHEC = "L'aide n'a pas pu lire vos photos. Vos photos sont gardées : continuez à la main.";
    const ECHEC_MESSAGE = "L'aide n'a pas pu lire votre message. Continuez à la main.";
    const RIEN = "L'aide n'a rien trouvé de plus à remplir. Continuez à la main.";
    const studioMeuble = lectureFactice({
      champs: {
        type: { valeur: 'studio', source: 'dit' },
        furnished: { valeur: true, source: 'vu' },
        quartier: { valeur: 'bastos', source: 'dit' },
      },
    });
    const bandeau = () => propre(el.querySelector('.bandeau')?.textContent);
    const groupe = (legende: string) =>
      propre([...el.querySelectorAll('fieldset')].find((f) => propre(f.querySelector('legend')?.textContent).startsWith(legende))?.textContent);

    afterEach(() => vi.useRealTimers());

    async function ecranAide(texte = MESSAGE): Promise<void> {
      publication = publicationFactice();
      await creerPage();
      const champTexte = el.querySelector<HTMLTextAreaElement>('textarea')!;
      champTexte.value = texte;
      champTexte.dispatchEvent(new Event('input'));
      await stable();
    }
    async function lireAvec(reponse: Observable<Lecture>): Promise<void> {
      publication.lire.mockReturnValue(reponse);
      await cliquer('Remplir mon annonce');
    }

    it('la ville retenue (Douala) : la lecture la reçoit, et le brouillon part de Douala', async () => {
      localStorage.setItem('bn.ville', JSON.stringify('douala'));
      await ecranAide();
      await lireAvec(of(studioMeuble));
      expect(publication.lire).toHaveBeenCalledWith([], MESSAGE, 'douala');
      await pause(600);
      expect(brouillonGarde()?.modele.ville).toBe('douala');
    });

    it('remplir applique la lecture', async () => {
      await ecranAide();
      await lireAvec(of(studioMeuble));
      expect(publication.lire).toHaveBeenCalledWith([], MESSAGE, 'yaounde');
      expect(etape()).toBe('Étape 1 sur 5');
      expect(bandeau()).toBe('Nous avons rempli 3 champs. Vérifiez chaque étape.');
      expect(el.querySelector('.bandeau')?.getAttribute('role')).toBe('status');
      expect(champ('Studio').checked).toBe(true);
      expect(groupe('Type de logement')).toContain('À vérifier');
      expect(groupe('Le logement est-il meublé')).toContain('vu sur les photos');
      await pause(600);
      expect(brouillonGarde().aide.utilisee).toBe(true);
    });

    it('le singulier', async () => {
      await ecranAide();
      await lireAvec(of(lectureFactice({ champs: { type: { valeur: 'studio', source: 'dit' } } })));
      expect(bandeau()).toBe('Nous avons rempli 1 champ. Vérifiez chaque étape.');
    });

    it('le bandeau disparaît au premier Continuer, ou au retour à l\'écran d\'aide', async () => {
      await ecranAide();
      await lireAvec(of(studioMeuble));
      await cliquer('Retour');
      expect(bandeau()).toBe('');
      await lireAvec(of(studioMeuble));
      expect(bandeau()).not.toBe('');
      await cliquer('Continuer');
      expect(bandeau()).toBe('');
    });

    it("rien de rempli sur un message seul, l'IA muette : le bandeau parle du message, pas de photos", async () => {
      await ecranAide();
      await lireAvec(of(lectureFactice({ ia: false })));
      expect(etape()).toBe('Étape 1 sur 5');
      expect(bandeau()).toBe(ECHEC_MESSAGE);
      await pause(600);
      expect(brouillonGarde().aide.utilisee).toBe(false);
    });

    it("erreur réseau : bandeau d'échec, photos gardées", async () => {
      publication = publicationFactice();
      photos.elements.set([element('t1')]);
      await creerPage();
      await lireAvec(throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'Erreur' } })));
      expect(bandeau()).toBe(ECHEC);
      expect(etape()).toBe('Étape 1 sur 5');
      expect(photos.elements()).toHaveLength(1);
      expect(photos.retirer).not.toHaveBeenCalled();
    });

    it('délai dépassé', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      await ecranAide();
      await lireAvec(new Subject<Lecture>());
      expect(page()).toContain('On lit vos photos et votre message…');
      vi.advanceTimersByTime(27_999);
      await stable();
      expect(bandeau()).toBe('');
      vi.advanceTimersByTime(1);
      await stable();
      expect(bandeau()).toBe(ECHEC_MESSAGE);
      expect(etape()).toBe('Étape 1 sur 5');
    });

    it("l'IA a répondu mais n'a rien de nouveau : un bandeau qui le dit, sans parler d'échec", async () => {
      await ecranAide();
      await lireAvec(of(lectureFactice({})));
      expect(etape()).toBe('Étape 1 sur 5');
      expect(bandeau()).toBe(RIEN);
    });

    it('quitter la page arrête la lecture en cours', async () => {
      await ecranAide();
      const reponse = new Subject<Lecture>();
      await lireAvec(reponse);
      expect(reponse.observed).toBe(true);
      fixture.destroy();
      expect(reponse.observed).toBe(false);
    });

    it('Recommencer arrête une lecture en cours', async () => {
      brouillonAide(0, MODELE_VIDE, { ...sansAide, texte: MESSAGE, utilisee: false });
      publication = publicationFactice();
      await creerPage();
      const reponse = new Subject<Lecture>();
      await lireAvec(reponse);
      await cliquer('Recommencer');
      expect(reponse.observed).toBe(false);
      expect(page()).not.toContain('On lit vos photos et votre message…');
      expect(titre()).toBe('Publiez en 2 minutes');
    });

    it('une photo disparue du serveur pendant la lecture est marquée, et le bandeau le dit', async () => {
      publication = publicationFactice();
      photos.elements.set([element('t1'), element('t2')]);
      await creerPage();
      await lireAvec(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: { code: 'photos_introuvables', message: 'Certaines photos sont introuvables : envoyez-les de nouveau.', tokens: ['t2'] },
            }),
        ),
      );
      expect(photos.marquerDisparues).toHaveBeenCalledWith(['t2']);
      expect(bandeau()).toBe("L'aide n'a pas pu lire vos photos : remettez à l'étape Photos celles qui sont signalées, ou continuez à la main.");
    });

    it('pendant la lecture, Annuler revient à l\'écran d\'aide sans rien changer', async () => {
      await ecranAide();
      const reponse = new Subject<Lecture>();
      await lireAvec(reponse);
      expect(page()).toContain('On lit vos photos et votre message…');
      expect(el.querySelector('[role="status"]')).not.toBeNull();
      await cliquer('Annuler');
      expect(page()).not.toContain('On lit vos photos et votre message…');
      expect(propre(el.querySelector('h2')?.textContent)).toBe('Publiez en 2 minutes');
      reponse.next(studioMeuble);
      await stable();
      expect(propre(el.querySelector('h2')?.textContent)).toBe('Publiez en 2 minutes');
      expect(reponse.observed).toBe(false);
      await cliquer('Remplir moi-même');
      expect(champ('Studio').checked).toBe(false);
    });

    it('le focus passe de « Remplir mon annonce » à « Annuler », et revient après Annuler', async () => {
      await ecranAide();
      await lireAvec(new Subject<Lecture>());
      expect(document.activeElement).toBe(bouton('Annuler'));
      await cliquer('Annuler');
      expect(document.activeElement).toBe(bouton('Remplir mon annonce'));
    });

    it("« On lit… » et le bandeau s'écrivent dans des zones d'annonce déjà présentes", async () => {
      await ecranAide();
      const statut = el.querySelector('bn-etape-aide [role="status"]');
      const zoneBandeau = el.querySelector('.bandeau[role="status"]');
      expect(statut).not.toBeNull();
      expect(propre(statut?.textContent)).toBe('');
      expect(zoneBandeau).not.toBeNull();
      expect(propre(zoneBandeau?.textContent)).toBe('');
      const reponse = new Subject<Lecture>();
      await lireAvec(reponse);
      expect(el.querySelector('bn-etape-aide [role="status"]')).toBe(statut);
      expect(propre(statut?.textContent)).toBe('On lit vos photos et votre message…');
      reponse.next(studioMeuble);
      await stable();
      expect(el.querySelector('.bandeau[role="status"]')).toBe(zoneBandeau);
      expect(propre(zoneBandeau?.textContent)).toBe('Nous avons rempli 3 champs. Vérifiez chaque étape.');
    });

    it('attend les photos en route', async () => {
      publication = publicationFactice();
      photos.elements.set([element('t1', 'envoi'), element('t2')]);
      await creerPage();
      await lireAvec(of(studioMeuble));
      expect(publication.lire).not.toHaveBeenCalled();
      photos.elements.set([element('t1'), element('t2')]);
      await stable();
      expect(publication.lire).toHaveBeenCalledWith(['t1', 't2'], '', 'yaounde');
      expect(etape()).toBe('Étape 1 sur 5');
    });

    it('une photo encore en traitement sur le serveur part avec les autres, et la lecture reprend tant que le serveur la traite', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      publication = publicationFactice();
      photos.elements.set([element('t1'), element('t2', 'traitement')]);
      await creerPage();
      const enCours = () => throwError(() => new HttpErrorResponse({ status: 409, error: { code: 'photos_en_cours', message: 'En cours' } }));
      publication.lire
        .mockReturnValueOnce(enCours())
        .mockReturnValueOnce(enCours())
        .mockReturnValueOnce(enCours())
        .mockReturnValueOnce(of(studioMeuble));
      await cliquer('Remplir mon annonce');
      expect(publication.lire).toHaveBeenCalledWith(['t1', 't2'], '', 'yaounde');
      for (let i = 0; i < 3; i++) {
        vi.advanceTimersByTime(2_000);
        await stable();
      }
      expect(publication.lire).toHaveBeenCalledTimes(4);
      expect(bandeau()).toBe('Nous avons rempli 3 champs. Vérifiez chaque étape.');
    });

    it("l'attente des envois ne compte pas dans le délai de la lecture", async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      photos.elements.set([element('t1', 'envoi')]);
      await ecranAide();
      await lireAvec(of(studioMeuble));
      expect(page()).toContain('On lit vos photos et votre message…');
      vi.advanceTimersByTime(40_000);
      await stable();
      expect(bandeau()).toBe('');
      expect(publication.lire).not.toHaveBeenCalled();
      photos.elements.set([element('t1')]);
      await stable();
      expect(publication.lire).toHaveBeenCalledWith(['t1'], MESSAGE, 'yaounde');
      expect(bandeau()).toBe('Nous avons rempli 3 champs. Vérifiez chaque étape.');
    });

    it("l'IA n'a pas répondu sur des photos : bandeau d'échec, ce que les règles ont lu reste", async () => {
      publication = publicationFactice();
      photos.elements.set([element('t1')]);
      await creerPage();
      await lireAvec(of(lectureFactice({ ia: false, champs: { type: { valeur: 'studio', source: 'dit' } } })));
      expect(bandeau()).toBe(ECHEC);
      expect(champ('Studio').checked).toBe(true);
    });

    it("l'IA n'a pas répondu sur un message seul : le compte des champs lus", async () => {
      await ecranAide();
      await lireAvec(of(lectureFactice({ ia: false, champs: { type: { valeur: 'studio', source: 'dit' } } })));
      expect(bandeau()).toBe('Nous avons rempli 1 champ. Vérifiez chaque étape.');
    });

    it('une photo en échec ne bloque pas', async () => {
      publication = publicationFactice();
      photos.elements.set([element('t1', 'echec'), element('t2')]);
      await creerPage();
      await lireAvec(of(studioMeuble));
      expect(publication.lire).toHaveBeenCalledWith(['t2'], '', 'yaounde');
    });

    it('photos en cours côté serveur : une nouvelle tentative', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      await ecranAide();
      publication.lire
        .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { code: 'photos_en_cours', message: 'En cours' } })))
        .mockReturnValueOnce(of(studioMeuble));
      await cliquer('Remplir mon annonce');
      expect(publication.lire).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(2_000);
      await stable();
      expect(publication.lire).toHaveBeenCalledTimes(2);
      expect(bandeau()).toBe('Nous avons rempli 3 champs. Vérifiez chaque étape.');
    });

    it('la couverture proposée passe en premier', async () => {
      publication = publicationFactice();
      photos.elements.set([element('t1'), element('t2')]);
      await creerPage();
      await lireAvec(of(lectureFactice({ couverture: 't2', alertes: [{ photo: 't1', motif: 'floue' }] })));
      expect(photos.mettreEnPremier).toHaveBeenCalledWith('id-t2');
      await pause(600);
      expect(brouillonGarde().aide.marques.couverture).toBe('t2');
      expect(brouillonGarde().aide.alertes).toEqual([{ photo: 't1', motif: 'floue' }]);
    });

    it('une couverture choisie à la main est gardée', async () => {
      publication = publicationFactice();
      brouillonAide(0, { ...MODELE_VIDE, equipments: [] }, { ...sansAide, utilisee: false, couvertureChoisie: true });
      photos.elements.set([element('t1'), element('t2')]);
      await creerPage();
      await lireAvec(of(lectureFactice({ couverture: 't2' })));
      expect(photos.mettreEnPremier).not.toHaveBeenCalled();
    });

    it("relancer ne recoche pas un équipement que la personne a décoché", async () => {
      publication = publicationFactice();
      const marquees = { ...sansAide.marques, equipements: { wifi: 'vu' as const, forage: 'vu' as const } };
      brouillonAide(4, { ...complet, equipments: ['wifi', 'forage'] }, { ...sansAide, marques: marquees });
      photos.elements.set([element('t1')]);
      await creerPage();
      [...el.querySelectorAll('label.puce')].find((l) => propre(l.textContent).startsWith('Wi-Fi'))?.querySelector('input')?.click();
      await stable();
      for (let i = 0; i < 4; i++) {
        await cliquer('Retour');
      }
      await lireAvec(of(lectureFactice({ champs: { equipments: { valeur: ['wifi', 'forage'], source: 'vu' } } })));
      await pause(600);
      expect(brouillonGarde().modele.equipments).toEqual(['forage']);
      expect(brouillonGarde().aide.marques.retires).toEqual(['wifi']);
    });

    it('relancer ne remplace pas un champ modifié', async () => {
      await ecranAide();
      await lireAvec(of(studioMeuble));
      await choisir('Chambre');
      await cliquer('Retour');
      await lireAvec(of(studioMeuble));
      expect(champ('Chambre').checked).toBe(true);
      expect(groupe('Type de logement')).not.toContain('À vérifier');
      expect(groupe('Le logement est-il meublé')).toContain('À vérifier');
    });

    it("l'envoi porte la source", async () => {
      brouillonAide(5, complet, { ...sansAide, utilisee: true });
      utilisateur.set(brice);
      photos.elements.set([element('t1')]);
      await creerPage();
      await cliquer("Envoyer l'annonce");
      expect(creer.mock.calls[0][0]).toMatchObject({ source: 'assistant' });
    });

    it("sans l'aide, l'envoi porte la source formulaire", async () => {
      brouillon(5);
      utilisateur.set(brice);
      photos.elements.set([element('t1')]);
      await creerPage();
      await cliquer("Envoyer l'annonce");
      expect(creer.mock.calls[0][0]).toMatchObject({ source: 'formulaire' });
    });
  });
});