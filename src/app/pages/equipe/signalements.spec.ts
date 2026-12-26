import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import {
  annonceEquipe,
  bouton,
  champ,
  dialogue,
  propre,
  proprietaire,
  refusApi,
  signalementEquipe,
  taper,
  tic,
  unePage,
  utilisateur,
} from '../../../testing/equipe';
import { DecisionEquipe, EquipeApi } from '../../api/equipe.api';
import { AnnonceEquipe, Page, SignalementEquipe, User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { Signalements } from './signalements';

const autre = signalementEquipe({
  annonce: {
    reference: 'BN-5000',
    title: 'Studio à Essos',
    status: 'masquee',
    hidden_reason: 'equipe',
    owner: { id: 8, phone: '+237655443322', email: null, first_name: 'Joël', last_name: 'Abena', status: 'bloque' },
  },
  reports: [{ reason: 'prix_faux', comment: null, reporter_phone: null, created_at: '2026-12-22T10:00:00+01:00' }],
  visit_fee: false,
  since: '2026-12-22T10:00:00+01:00',
});

describe('Signalements', () => {
  let fixture: ComponentFixture<Signalements>;
  let el: HTMLElement;
  let signalements: Mock<(page: number) => Observable<Page<SignalementEquipe>>>;
  let classer: Mock<(ref: string, text?: string) => Observable<void>>;
  let bloquer: Mock<(id: number) => Observable<User>>;
  let decider: Mock<(ref: string, action: DecisionEquipe, corps?: { text?: string }) => Observable<AnnonceEquipe>>;

  beforeEach(() => {
    signalements = vi.fn(() => of(unePage([signalementEquipe(), autre])));
    classer = vi.fn(() => of(undefined));
    bloquer = vi.fn(() => of(utilisateur({ id: 7, status: 'bloque' })));
    decider = vi.fn(() => of(annonceEquipe({ status: 'masquee', hidden_reason: 'equipe' })));
  });

  async function ouvrir(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { signalements, classer, bloquer, decider } },
        { provide: SessionService, useValue: { expiree: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(Signalements);
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));
  const fiche = (ref: string) => [...el.querySelectorAll<HTMLElement>('article.signalee')].find((a) => a.textContent?.includes(ref));

  it('frais de visite signalés', async () => {
    await ouvrir();
    expect(propre(fiche('BN-4821')?.querySelector('.frais')?.textContent)).toBe('Frais de visite');
    expect(fiche('BN-5000')?.querySelector('.frais')).toBeNull();
    const texte = propre(fiche('BN-4821')!.textContent);
    expect(texte).toContain('Chambre moderne');
    expect(texte).toContain('En ligne');
    expect(texte).toContain('Depuis le 24 décembre 2026');
    expect(texte).toContain("On m'a demandé de payer la visite");
    expect(texte).toContain('On me demande 5 000 F pour visiter.');
    expect(texte).toContain('+237 6 99 00 00 01');
    expect(texte).toContain('Bailleur : Brice Talla, +237 6 77 00 11 22');
    expect(propre(fiche('BN-5000')!.textContent)).toContain('Sans numéro');
    // Chaque signalement se lit d'une traite : motif, commentaire, numéro, date.
    expect(propre(fiche('BN-4821')!.querySelector('.rapports li')?.textContent)).toBe(
      "On m'a demandé de payer la visite On me demande 5 000 F pour visiter. +237 6 99 00 00 01 le 24 décembre 2026",
    );
    expect(propre(fiche('BN-5000')!.querySelector('.rapports li')?.textContent)).toBe("Le prix n'est pas le bon Sans numéro le 22 décembre 2026");
    expect(fiche('BN-4821')!.querySelector('a')?.getAttribute('href')).toBe('/equipe/annonces/BN-4821');
  });

  it("affiche l'email d'un bailleur sans numéro", async () => {
    const annonce = { ...signalementEquipe().annonce, owner: { ...proprietaire, phone: null, email: 'awa@exemple.cm' } };
    signalements = vi.fn(() => of(unePage([signalementEquipe({ annonce })])));
    await ouvrir();
    expect(propre(fiche('BN-4821')!.textContent)).toContain('Bailleur : Brice Talla, awa@exemple.cm');
  });

  it("les actions selon l'annonce et son bailleur", async () => {
    await ouvrir();
    const noms = (f: HTMLElement) => [...f.querySelectorAll('.actions a, .actions button')].map((b) => propre(b.textContent));
    expect(noms(fiche('BN-4821')!)).toEqual(["Voir l'annonce", 'Masquer', 'Retirer', 'Bloquer le bailleur', 'Classer']);
    // Déjà masquée par l'équipe, bailleur déjà bloqué.
    expect(noms(fiche('BN-5000')!)).toEqual(["Voir l'annonce", 'Retirer', 'Classer']);
    expect(propre(fiche('BN-5000')!.textContent)).toContain('Compte bloqué');
  });

  it('classer', async () => {
    await ouvrir();
    bouton(fiche('BN-4821')!, 'Classer').click();
    await stable();
    const d = dialogue(el);
    taper(champ<HTMLTextAreaElement>(d, 'Note interne (facultatif)'), 'Vérifié par téléphone');
    bouton(d, 'Classer').click();
    await stable();
    expect(classer).toHaveBeenCalledWith('BN-4821', 'Vérifié par téléphone');
    expect(fiche('BN-4821')).toBeUndefined();
    expect(fiche('BN-5000')).toBeDefined();
    expect(messages()).toContain('Signalements classés.');
  });

  it("bloquer le bailleur demande d'abord", async () => {
    await ouvrir();
    bouton(fiche('BN-4821')!, 'Bloquer le bailleur').click();
    await stable();
    let d = dialogue(el);
    expect(propre(d.textContent)).toContain('Bloquer Brice Talla ? Il ne pourra plus se connecter, et ses annonces en ligne seront masquées.');
    bouton(d, 'Annuler').click();
    await stable();
    expect(bloquer).not.toHaveBeenCalled();
    expect(el.querySelector('dialog[open]')).toBeNull();

    bouton(fiche('BN-4821')!, 'Bloquer le bailleur').click();
    await stable();
    d = dialogue(el);
    bouton(d, 'Bloquer').click();
    await stable();
    expect(bloquer).toHaveBeenCalledWith(7);
    expect(messages()).toContain('Compte bloqué.');
    // La liste est relue : l'annonce du bailleur bloqué a été masquée.
    expect(signalements).toHaveBeenCalledTimes(2);
  });

  it("masquer l'annonce signalée", async () => {
    await ouvrir();
    bouton(fiche('BN-4821')!, 'Masquer').click();
    await stable();
    bouton(dialogue(el), "Masquer l'annonce").click();
    await stable();
    expect(decider).toHaveBeenCalledWith('BN-4821', 'masquer', undefined);
    expect(messages()).toContain('Annonce masquée.');
    expect(propre(fiche('BN-4821')!.textContent)).toContain("Masquée par l'équipe");
  });

  it("un membre de l'équipe ne se bloque pas", async () => {
    bloquer = vi.fn(refusApi(403, 'action_interdite'));
    await ouvrir();
    bouton(fiche('BN-4821')!, 'Bloquer le bailleur').click();
    await stable();
    bouton(dialogue(el), 'Bloquer').click();
    await stable();
    expect(messages()).toContain("Impossible : c'est un membre de l'équipe.");
  });

  it('aucun signalement ouvert', async () => {
    signalements = vi.fn(() => of(unePage([])));
    await ouvrir();
    expect(propre(el.textContent)).toContain('Aucun signalement ouvert.');
  });
});
