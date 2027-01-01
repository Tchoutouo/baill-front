import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { annonceEquipe, bouton, champ, choisir, dialogue, MOTIFS, propre, refusApi, taper, tic } from '../../../testing/equipe';
import { referentielFactice } from '../../../testing/referentiel';
import { DecisionEquipe, EquipeApi } from '../../api/equipe.api';
import { AnnonceEquipe } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { actionsEquipe, PageAnnonceEquipe } from './annonce-equipe';

describe('PageAnnonceEquipe', () => {
  let fixture: ComponentFixture<PageAnnonceEquipe>;
  let el: HTMLElement;
  let annonce: Mock<(ref: string) => Observable<AnnonceEquipe>>;
  let decider: Mock<(ref: string, action: DecisionEquipe, corps?: { reason?: string; text?: string }) => Observable<AnnonceEquipe>>;
  let navigate: Mock;

  beforeEach(() => {
    decider = vi.fn(() => of(annonceEquipe()));
  });

  async function ouvrir(a: AnnonceEquipe = annonceEquipe()): Promise<void> {
    annonce = vi.fn(() => of(a));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { annonce, decider, motifs: () => of(MOTIFS) } },
        { provide: ReferentielService, useValue: referentielFactice() },
        { provide: SessionService, useValue: { expiree: vi.fn() } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as unknown as Mock;
    fixture = TestBed.createComponent(PageAnnonceEquipe);
    fixture.componentRef.setInput('ref', 'BN-4821');
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const page = () => propre(el.textContent);
  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));

  it("les actions selon l'état", () => {
    expect(actionsEquipe(annonceEquipe())).toEqual(['accepter', 'refuser']);
    expect(actionsEquipe(annonceEquipe({ status: 'en_ligne' }))).toEqual(['masquer', 'retirer']);
    expect(actionsEquipe(annonceEquipe({ status: 'masquee', hidden_reason: 'equipe' }))).toEqual(['remettre', 'retirer']);
    expect(actionsEquipe(annonceEquipe({ status: 'masquee', hidden_reason: 'disponibilite' }))).toEqual(['retirer']);
    expect(actionsEquipe(annonceEquipe({ status: 'louee' }))).toEqual(['retirer']);
    expect(actionsEquipe(annonceEquipe({ status: 'refusee' }))).toEqual(['retirer']);
    // Des modifications sur une annonce en ligne : les relire, sans perdre « Masquer » ni « Retirer ».
    expect(actionsEquipe(annonceEquipe({ status: 'en_ligne', pending: { fields: ['title'], since: null } }))).toEqual([
      'accepter',
      'refuser',
      'masquer',
      'retirer',
    ]);
    // Une annonce retirée ne se retire pas deux fois.
    expect(actionsEquipe(annonceEquipe({ status: 'retiree' }))).toEqual([]);
  });

  it("l'en-tête dit d'où vient l'annonce", async () => {
    const tete = () => propre(el.querySelector('.tete-equipe')?.textContent);
    await ouvrir(annonceEquipe({ source: 'assistant' }));
    expect(tete()).toContain("Remplie avec l'aide de l'IA");
    TestBed.resetTestingModule();
    await ouvrir(annonceEquipe({ source: 'whatsapp' }));
    expect(tete()).toContain('Venue de WhatsApp');
    TestBed.resetTestingModule();
    await ouvrir(annonceEquipe({ source: 'formulaire' }));
    expect(tete()).not.toContain("Remplie avec l'aide de l'IA");
    expect(tete()).not.toContain('Venue de WhatsApp');
  });

  it('accepter', async () => {
    await ouvrir();
    bouton(el, 'Accepter').click();
    await stable();
    expect(decider).toHaveBeenCalledWith('BN-4821', 'accepter');
    expect(navigate).toHaveBeenCalledWith(['/equipe/relecture']);
    expect(messages()).toContain('Annonce acceptée.');
  });

  it('refuser avec un motif', async () => {
    await ouvrir();
    bouton(el, 'Refuser').click();
    await stable();
    const d = dialogue(el);
    expect([...champ<HTMLSelectElement>(d, 'Motif').options].map((o) => propre(o.textContent))).toEqual([
      'Choisir un motif',
      'Photos floues ou absentes',
      'Autre',
    ]);
    choisir(champ<HTMLSelectElement>(d, 'Motif'), 'photos');
    taper(champ<HTMLTextAreaElement>(d, 'Message au bailleur'), 'Photos floues');
    await stable();
    bouton(d, "Refuser l'annonce").click();
    await stable();
    expect(decider).toHaveBeenCalledWith('BN-4821', 'refuser', { reason: 'photos', text: 'Photos floues' });
    expect(navigate).toHaveBeenCalledWith(['/equipe/relecture']);
    expect(messages()).toContain('Annonce refusée.');
  });

  it('motif Autre sans message', async () => {
    await ouvrir();
    bouton(el, 'Refuser').click();
    await stable();
    const d = dialogue(el);
    choisir(champ<HTMLSelectElement>(d, 'Motif'), 'autre');
    await stable();
    bouton(d, "Refuser l'annonce").click();
    await stable();
    expect(propre(d.textContent)).toContain('Précisez le motif.');
    expect(decider).not.toHaveBeenCalled();
  });

  it('sans motif choisi : aucun appel', async () => {
    await ouvrir();
    bouton(el, 'Refuser').click();
    await stable();
    const d = dialogue(el);
    bouton(d, "Refuser l'annonce").click();
    await stable();
    expect(propre(d.textContent)).toContain('Choisissez un motif.');
    expect(decider).not.toHaveBeenCalled();
  });

  it('photos encore en traitement', async () => {
    decider = vi.fn(refusApi(409, 'photos_en_traitement'));
    await ouvrir();
    bouton(el, 'Accepter').click();
    await stable();
    expect(messages()).toContain('Des photos sont encore en traitement. Réessayez dans une minute.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it("les autres refus de l'API", async () => {
    for (const [code, texte] of [
      ['photo_en_echec', "Une photo n'a pas pu être traitée : refusez l'annonce ou attendez que le bailleur la remplace."],
      ['compte_bloque', 'Le compte du bailleur est bloqué.'],
      ['action_impossible', "Cette action n'est pas possible dans l'état actuel de l'annonce."],
    ]) {
      decider = vi.fn(refusApi(409, code));
      await ouvrir();
      bouton(el, 'Accepter').click();
      await stable();
      expect(messages()).toContain(texte);
      TestBed.resetTestingModule();
    }
  });

  it('modifications proposées côte à côte', async () => {
    await ouvrir(
      annonceEquipe({
        status: 'en_ligne',
        pending: { fields: ['price_month'], since: '2026-12-24T10:00:00+01:00' },
        live: { price_month: 25000 },
        price_month: 30000,
      }),
    );
    const tableau = el.querySelector('.modifications table')!;
    expect([...tableau.querySelectorAll('thead th')].map((th) => propre(th.textContent))).toEqual(['Champ', 'En ligne', 'Proposé']);
    const ligne = [...tableau.querySelectorAll('tbody tr')].find((tr) => propre(tr.querySelector('th')?.textContent) === 'Loyer par mois');
    expect([...ligne!.querySelectorAll('td')].map((td) => td.textContent?.trim())).toEqual(['25\u202f000\u00a0FCFA', '30\u202f000\u00a0FCFA']);
  });

  it('historique', async () => {
    await ouvrir(
      annonceEquipe({
        history: [
          { decision: 'refuse', reason_code: 'photos', reason_text: null, by: { first_name: 'Awa', last_name: 'Ndiaye' }, at: '2026-12-20T10:00:00+01:00' },
          { decision: 'accepte', reason_code: null, reason_text: null, by: null, at: '2026-12-18T10:00:00+01:00' },
        ],
      }),
    );
    const lignes = [...el.querySelectorAll('.historique li')].map((li) => propre(li.textContent));
    expect(lignes[0]).toBe('Refusée par Awa Ndiaye le 20 décembre 2026 Photos floues ou absentes');
    expect(lignes[1]).toBe('Acceptée par le bailleur ou le système le 18 décembre 2026');
  });

  it('le bailleur, son compte et ses signalements', async () => {
    await ouvrir(annonceEquipe({ owner: { ...annonceEquipe().owner, status: 'bloque' }, open_reports: 2 }));
    expect(page()).toContain('Bailleur : Brice Talla, +237 6 77 00 11 22, inscrit le 10 mars 2026');
    expect(page()).toContain('Compte bloqué');
    const lien = [...el.querySelectorAll('a')].find((a) => propre(a.textContent) === '2 signalements ouverts');
    expect(lien?.getAttribute('href')).toBe('/equipe/signalements');
  });

  it("affiche l'email d'un bailleur sans numéro", async () => {
    await ouvrir(annonceEquipe({ owner: { ...annonceEquipe().owner, phone: null, email: 'awa@exemple.cm' } }));
    expect(page()).toContain('Bailleur : Brice Talla, awa@exemple.cm, inscrit le 10 mars 2026');
  });

  it("l'aperçu de la fiche, tel que les visiteurs la verront", async () => {
    await ouvrir();
    expect(propre(el.querySelector('bn-fiche-corps .titre')?.textContent)).toBe('Chambre moderne');
    expect(el.querySelectorAll('bn-fiche-corps bn-galerie img').length).toBeGreaterThan(0);
    // Un seul titre principal : celui de la page ; l'aperçu commence au niveau 2.
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('bn-fiche-corps h2.titre')).not.toBeNull();
  });

  it("l'aperçu dit la ville, et le quartier tapé à Douala, sans lien ni mini-carte", async () => {
    await ouvrir(annonceEquipe({ ville: 'douala', quartier: null, quartier_propose: 'Bonamoussadi', quartier_status: 'propose' }));
    expect(propre(el.querySelector('bn-fiche-corps .lieu')?.textContent)).toBe('Bonamoussadi, Douala, Derrière la pharmacie');
    expect(el.querySelector('bn-fiche-corps .lieu a')).toBeNull();
    expect(el.querySelector('bn-fiche-corps bn-mini-carte')).toBeNull();
  });

  it("l'aperçu à Yaoundé : « Melen, Yaoundé »", async () => {
    await ouvrir();
    expect(propre(el.querySelector('bn-fiche-corps .lieu')?.textContent)).toBe('Melen, Yaoundé, Derrière la pharmacie');
  });

  it('masquer avec une note interne, et rester sur la page', async () => {
    decider = vi.fn(() => of(annonceEquipe({ status: 'masquee', hidden_reason: 'equipe' })));
    await ouvrir(annonceEquipe({ status: 'en_ligne' }));
    bouton(el, 'Masquer').click();
    await stable();
    const d = dialogue(el);
    taper(champ<HTMLTextAreaElement>(d, 'Note interne (facultatif)'), 'Prix douteux');
    bouton(d, "Masquer l'annonce").click();
    await stable();
    expect(decider).toHaveBeenCalledWith('BN-4821', 'masquer', { text: 'Prix douteux' });
    expect(messages()).toContain('Annonce masquée.');
    expect(navigate).not.toHaveBeenCalled();
    // La page montre l'annonce à jour.
    expect(bouton(el, 'Remettre en ligne')).toBeTruthy();
  });

  it('remettre en ligne sans note', async () => {
    decider = vi.fn(() => of(annonceEquipe({ status: 'en_ligne' })));
    await ouvrir(annonceEquipe({ status: 'masquee', hidden_reason: 'equipe' }));
    bouton(el, 'Remettre en ligne').click();
    await stable();
    bouton(dialogue(el), 'Remettre en ligne').click();
    await stable();
    expect(decider).toHaveBeenCalledWith('BN-4821', 'remettre', undefined);
    expect(messages()).toContain('Annonce remise en ligne.');
  });

  it('annonce inconnue : la page introuvable', async () => {
    annonce = vi.fn(refusApi(404, 'introuvable'));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { annonce, decider, motifs: () => of(MOTIFS) } },
        { provide: ReferentielService, useValue: referentielFactice() },
        { provide: SessionService, useValue: { expiree: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(PageAnnonceEquipe);
    fixture.componentRef.setInput('ref', 'BN-0000');
    el = fixture.nativeElement;
    await stable();
    expect(el.querySelector('bn-introuvable')).not.toBeNull();
  });
});
