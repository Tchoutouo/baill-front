import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FieldTree, form } from '@angular/forms/signals';
import { clearTranslations, loadTranslations } from '@angular/localize';
import { annonceEquipe } from '../../testing/equipe';
import { EQUIPEMENTS } from '../../testing/referentiel';
import { AnnonceBailleur, Quartier, Ville } from '../api/modeles';
import {
  carteApercu,
  champsDepuisModele,
  champsModifies,
  etapeDe,
  ficheApercu,
  nomDeQuartier,
  MODELE_VIDE,
  ModeleAnnonce,
  modeleDepuisAnnonce,
  schemaAnnonce,
  titrePropose,
} from './annonce-form';

/** Un studio meublé loué à la nuit, avec des champs du mois restés d'un premier choix. */
const nuit: ModeleAnnonce = {
  ...MODELE_VIDE,
  publisher: 'proprietaire',
  furnished: true,
  location: 'nuit',
  type: 'studio',
  quartier: 'bastos',
  landmark: '  ',
  price_month: 60000,
  advance_months: 2,
  deposit_months: 1,
  agent_commission: 10000,
  price_night: 15000,
  price_week: 90000,
  stay_deposit: 20000,
  equipments: ['wifi'],
  title: '  Studio meublé à Bastos ',
  description: 'Un studio clair et calme, près du marché.',
  whatsapp_phone: '6 99 12 34 56',
  call_phone: '',
  consent: true,
};

const propre = (s: string | undefined) => s?.replace(/\s+/g, ' ') ?? null;

/** Un studio meublé de propriétaire, loué au mois et à la nuit, tel que l'API le rend au bailleur. */
function annonce(changements: Partial<AnnonceBailleur> = {}): AnnonceBailleur {
  return {
    publisher: 'proprietaire',
    furnished: true,
    type: 'studio',
    quartier: 'bastos',
    quartier_propose: null,
    ville: 'yaounde',
    quartier_status: 'valide',
    landmark: null,
    price_month: 25000,
    advance_months: 2,
    deposit_months: 1,
    agent_commission: null,
    price_night: 15000,
    price_week: 90000,
    stay_deposit: 20000,
    equipments: ['wifi', 'forage'],
    title: 'Studio meublé à Bastos',
    description: 'Un studio clair et calme, près du marché.',
    whatsapp_phone: '+237699123456',
    call_phone: '+237677000000',
    photos: [],
    reference: 'BN-4821',
    slug: 'studio-meuble-a-bastos',
    status: 'en_ligne',
    hidden_reason: null,
    refusal: null,
    pending: null,
    counters: { views: 0, whatsapp: 0, calls: 0 },
    entry: null,
    submitted_at: null,
    published_at: null,
    confirmed_at: null,
    confirm_before: null,
    source: 'formulaire',
    ...changements,
  };
}

function formulaire(changements: Partial<ModeleAnnonce>) {
  return TestBed.runInInjectionContext(() => form(signal<ModeleAnnonce>({ ...nuit, ...changements }), schemaAnnonce));
}

/** Le premier message du champ, espaces insécables comprises remises à plat. */
function message(champ: FieldTree<unknown>): string | null {
  return propre(champ().errors()[0]?.message);
}

describe('annonce-form', () => {
  afterEach(() => clearTranslations());

  it('meublé à la nuit, propriétaire', () => {
    const c = champsDepuisModele(nuit, ['t1', 't2']);
    expect(c).toMatchObject({
      publisher: 'proprietaire',
      furnished: true,
      type: 'studio',
      quartier: 'bastos',
      photos: ['t1', 't2'],
      price_night: 15000,
      price_week: 90000,
      stay_deposit: 20000,
      equipments: ['wifi'],
      title: 'Studio meublé à Bastos',
      whatsapp_phone: '+237699123456',
      consent: true,
    });
    expect(c.price_month).toBeNull();
    expect(c.advance_months).toBeNull();
    expect(c.deposit_months).toBeNull();
    expect(c.agent_commission).toBeNull();
    // Facultatifs laissés vides : rien n'est envoyé pour eux.
    expect(c.landmark).toBeNull();
    expect(c.call_phone).toBeNull();
  });

  it('agent au mois', () => {
    const c = champsDepuisModele({ ...nuit, publisher: 'agent', location: 'mois', agent_commission: 25000, call_phone: '222 23 45 67' }, ['t1']);
    expect(c).toMatchObject({ price_month: 60000, advance_months: 2, deposit_months: 1, agent_commission: 25000, call_phone: '+237222234567' });
    expect(c.price_night).toBeNull();
    expect(c.price_week).toBeNull();
    expect(c.stay_deposit).toBeNull();
  });

  it("non meublé : au mois, quelle que soit la façon de louer gardée d'avant", () => {
    const c = champsDepuisModele({ ...nuit, furnished: false, location: 'nuit' }, ['t1']);
    expect(c).toMatchObject({ furnished: false, price_month: 60000, advance_months: 2, deposit_months: 1 });
    expect(c.price_night).toBeNull();
    expect(c.agent_commission).toBeNull();
  });

  it('les deux : les prix du mois et de la nuit', () => {
    const c = champsDepuisModele({ ...nuit, location: 'les_deux', landmark: ' Près de la poste ' }, ['t1']);
    expect(c).toMatchObject({ price_month: 60000, price_night: 15000, price_week: 90000, landmark: 'Près de la poste' });
  });

  it('titre proposé', () => {
    expect(titrePropose('studio', true, 'Bastos')).toBe('Studio meublé à Bastos');
    expect(titrePropose('chambre', false, 'Melen')).toBe('Chambre à Melen');
    expect(titrePropose('maison', null, 'Odza')).toBe('Maison à Odza');
    expect(titrePropose(null, true, 'Bastos')).toBe('');
    expect(titrePropose('studio', true, null)).toBe('');
  });

  it('titre proposé, en anglais', () => {
    loadTranslations({
      'annonce.titrePropose': '{$type} in {$quartier}',
      'fiche.studioMeuble': 'Furnished studio',
      'type.chambre': 'Room',
    });
    expect(titrePropose('studio', true, 'Bastos')).toBe('Furnished studio in Bastos');
    expect(titrePropose('chambre', false, 'Melen')).toBe('Room in Melen');
  });

  it('le modèle vide est à Yaoundé, quartier de la liste', () => {
    expect(MODELE_VIDE.ville).toBe('yaounde');
    expect(MODELE_VIDE.quartier_propose).toBeNull();
    expect(etapeDe('ville')).toBe(1);
    expect(etapeDe('quartier_propose')).toBe(1);
  });

  it("étape d'un champ", () => {
    expect(etapeDe('price_week')).toBe(3);
    expect(etapeDe('photos')).toBe(2);
    expect(etapeDe('photos.0')).toBe(2);
    expect(etapeDe('quartier')).toBe(1);
    expect(etapeDe('equipments.1')).toBe(4);
    expect(etapeDe('whatsapp_phone')).toBe(5);
    expect(etapeDe('inconnu')).toBe(5);
  });

  it('règles', () => {
    expect(message(formulaire({ price_night: 15000, price_week: 200000 }).price_week)).toBe(
      "Le prix à la semaine doit être entre le prix d'une nuit et celui de 7 nuits.",
    );
    expect(message(formulaire({ price_night: 15000, price_week: 10000 }).price_week)).toBe(
      "Le prix à la semaine doit être entre le prix d'une nuit et celui de 7 nuits.",
    );
    expect(formulaire({ price_night: 15000, price_week: 105000 }).price_week().valid()).toBe(true);
    expect(message(formulaire({ furnished: false, price_month: 4000 }).price_month)).toBe('Le loyer doit être entre 5 000 et 5 000 000 FCFA.');
    expect(message(formulaire({ whatsapp_phone: '222 23 45 67' }).whatsapp_phone)).toBe('Il faut un numéro de mobile (il commence par 6).');
    expect(message(formulaire({ whatsapp_phone: '  ' }).whatsapp_phone)).toBe('Indiquez votre numéro WhatsApp.');
    expect(message(formulaire({ price_night: 1500 }).price_night)).toBe('Le prix par nuit doit être entre 2 000 et 500 000 FCFA.');
    expect(message(formulaire({ stay_deposit: 1000001 }).stay_deposit)).toBe('1 000 000 FCFA au plus.');
    expect(message(formulaire({ title: ' Joli ' }).title)).toBe('Le titre doit faire entre 5 et 90 caractères.');
    expect(message(formulaire({ description: 'Trop court.' }).description)).toBe('La description doit faire entre 20 et 3 000 caractères.');
    expect(message(formulaire({ consent: false }).consent)).toBe('Vous devez accepter que vos numéros soient donnés.');
    expect(formulaire({}).call_phone().valid()).toBe(true);
    expect(formulaire({}).landmark().valid()).toBe(true);
  });

  it('le quartier : choisi dans la liste, ou tapé (2 à 60 caractères, lettres, chiffres et quelques signes)', () => {
    const REQUIS = 'Choisissez le quartier dans la liste, ou tapez son nom.';
    expect(message(formulaire({ quartier: null }).quartier)).toBe(REQUIS);
    // Tapé : le nom est requis, plus le quartier de la liste.
    expect(formulaire({ quartier: null, quartier_propose: 'Mvog Ada' }).quartier().valid()).toBe(true);
    expect(message(formulaire({ quartier: null, quartier_propose: '   ' }).quartier_propose)).toBe(REQUIS);
    expect(message(formulaire({ quartier: null, quartier_propose: 'A' }).quartier_propose)).toBe('Le nom du quartier doit faire de 2 à 60 caractères.');
    expect(message(formulaire({ quartier: null, quartier_propose: 'A'.repeat(61) }).quartier_propose)).toBe(
      'Le nom du quartier doit faire de 2 à 60 caractères.',
    );
    expect(message(formulaire({ quartier: null, quartier_propose: 'Akwa <b>' }).quartier_propose)).toBe(
      'Le nom du quartier ne prend que des lettres, des chiffres, des espaces, des tirets, des apostrophes et des points.',
    );
    expect(message(formulaire({ quartier: null, quartier_propose: '-Akwa' }).quartier_propose)).toBe(
      'Le nom du quartier ne prend que des lettres, des chiffres, des espaces, des tirets, des apostrophes et des points.',
    );
    expect(formulaire({ quartier: null, quartier_propose: '  Mvog   Ada ' }).quartier_propose().valid()).toBe(true);
    expect(formulaire({ quartier: null, quartier_propose: "Nkol-Eton 2, Mvog-Mbi" }).quartier_propose().valid()).toBe(false);
    expect(formulaire({ quartier: null, quartier_propose: "Ngoa-Ekellé O'Brien St. 2" }).quartier_propose().valid()).toBe(true);
    // Choisi dans la liste : le nom tapé n'est pas contrôlé.
    expect(formulaire({ quartier: 'bastos', quartier_propose: null }).quartier_propose().valid()).toBe(true);
  });

  it('nomDeQuartier : espaces du bord retirés, espaces en double ramenés à un', () => {
    expect(nomDeQuartier('  Mvog   Ada ')).toBe('Mvog Ada');
    expect(nomDeQuartier('Bona\tmoussadi')).toBe('Bona moussadi');
  });

  it('la ville et le quartier envoyés : tapé, ou de la liste', () => {
    const tape = champsDepuisModele({ ...nuit, ville: 'garoua', quartier: null, quartier_propose: '  Mvog   Ada ' }, []);
    expect(tape).toMatchObject({ ville: 'garoua', quartier: null, quartier_propose: 'Mvog Ada' });
    const liste = champsDepuisModele({ ...nuit, ville: 'douala', quartier: 'akwa', quartier_propose: null }, []);
    expect(liste).toMatchObject({ ville: 'douala', quartier: 'akwa', quartier_propose: null });
  });

  it('« Non » est une réponse : un logement non meublé se loue au mois', () => {
    const f = formulaire({ furnished: false, location: null });
    expect(f.furnished().valid()).toBe(true);
    expect(f.location().hidden()).toBe(true);
    expect(f.price_night().hidden()).toBe(true);
    expect(f().valid()).toBe(true);
    expect(message(formulaire({ furnished: null }).furnished)).toBe('Dites si le logement est meublé.');
    expect(message(formulaire({ location: null }).location)).toBe('Choisissez comment vous le louez.');
  });

  it('au mois : loyer, avance et caution ; commission pour un agent seulement', () => {
    const vide = { location: 'mois' as const, price_month: null, advance_months: null, deposit_months: null, agent_commission: null };
    const proprio = formulaire(vide);
    expect(message(proprio.price_month)).toBe('Indiquez le loyer par mois.');
    expect(message(proprio.advance_months)).toBe("Indiquez l'avance en mois (0 s'il n'y en a pas).");
    expect(message(proprio.deposit_months)).toBe("Indiquez la caution en mois (0 s'il n'y en a pas).");
    expect(proprio.agent_commission().hidden()).toBe(true);
    expect(proprio.price_night().hidden()).toBe(true);
    const agent = formulaire({ ...vide, publisher: 'agent' });
    expect(message(agent.agent_commission)).toBe("Indiquez votre commission (0 s'il n'y en a pas).");
    expect(message(formulaire({ location: 'mois', advance_months: 25 }).advance_months)).toBe("L'avance doit être entre 0 et 24 mois.");
    expect(message(formulaire({ location: 'mois', deposit_months: 13 }).deposit_months)).toBe('La caution doit être entre 0 et 12 mois.');
    expect(message(formulaire({ location: 'mois', advance_months: 1.5 }).advance_months)).toBe('Indiquez un nombre entier.');
    expect(formulaire({ location: 'mois', advance_months: 0, deposit_months: 0 })().valid()).toBe(true);
  });

  it("carte de l'aperçu : le total à l'entrée comme sur le site", () => {
    const c = carteApercu(
      { ...nuit, publisher: 'agent', furnished: false, price_month: 25000, advance_months: 2, deposit_months: 1, agent_commission: 25000 },
      'Bastos',
      null,
    );
    expect(c).toMatchObject({
      title: 'Studio meublé à Bastos',
      publisher: 'agent',
      quartier: { slug: 'bastos', name: 'Bastos' },
      price_month: 25000,
      entry_total: 100000,
      commission: 25000,
      price_night: null,
    });
    const n = carteApercu(nuit, 'Bastos', null);
    expect(n).toMatchObject({ price_month: null, entry_total: null, price_night: 15000, price_week: 90000 });
  });

  it('modèle depuis une annonce', () => {
    const m = modeleDepuisAnnonce(annonce());
    expect(m).toEqual({
      publisher: 'proprietaire',
      furnished: true,
      location: 'les_deux',
      type: 'studio',
      ville: 'yaounde',
      quartier: 'bastos',
      quartier_propose: null,
      landmark: '',
      price_month: 25000,
      advance_months: 2,
      deposit_months: 1,
      agent_commission: null,
      price_night: 15000,
      price_week: 90000,
      stay_deposit: 20000,
      equipments: ['wifi', 'forage'],
      title: 'Studio meublé à Bastos',
      description: 'Un studio clair et calme, près du marché.',
      whatsapp_phone: '6 99 12 34 56',
      call_phone: '6 77 00 00 00',
      consent: true,
    });
    expect(modeleDepuisAnnonce(annonce({ ville: 'garoua', quartier: null, quartier_propose: 'Poumpoumré' }))).toMatchObject({
      ville: 'garoua',
      quartier: null,
      quartier_propose: 'Poumpoumré',
    });
    expect(modeleDepuisAnnonce(annonce({ price_month: null, advance_months: null, deposit_months: null })).location).toBe('nuit');
    expect(modeleDepuisAnnonce(annonce({ price_night: null, price_week: null, stay_deposit: null })).location).toBe('mois');
    expect(modeleDepuisAnnonce(annonce({ furnished: false, price_night: null, price_week: null, stay_deposit: null })).location).toBeNull();
    // Le formulaire rempli ainsi est valide : on peut enregistrer sans rien toucher.
    expect(TestBed.runInInjectionContext(() => form(signal(modeleDepuisAnnonce(annonce())), schemaAnnonce))().valid()).toBe(true);
  });

  it('seulement les champs modifiés', () => {
    const avant = modeleDepuisAnnonce(annonce());
    expect(champsModifies(avant, { ...avant, price_month: 30000 }, ['t1'], ['t1'])).toEqual({ price_month: 30000 });
    expect(champsModifies(avant, { ...avant }, ['t1'], ['t1'])).toEqual({});
    // Écrit autrement, mais la même chose pour le back : rien ne part.
    expect(
      champsModifies(avant, { ...avant, title: ' Studio meublé à Bastos  ', whatsapp_phone: '699123456', equipments: ['forage', 'wifi'] }, ['t1'], ['t1']),
    ).toEqual({});
    expect(champsModifies(avant, { ...avant, call_phone: '6 55 44 33 22', landmark: ' Près du lycée ' }, ['t1'], ['t1'])).toEqual({
      call_phone: '+237655443322',
      landmark: 'Près du lycée',
    });
    expect(champsModifies(avant, { ...avant, equipments: ['wifi'] }, ['t1'], ['t1'])).toEqual({ equipments: ['wifi'] });
  });

  it("les photos si l'ordre change", () => {
    const avant = modeleDepuisAnnonce(annonce());
    expect(champsModifies(avant, avant, ['t1', 't2'], ['t2', 't1'])).toEqual({ photos: ['t2', 't1'] });
    expect(champsModifies(avant, avant, ['t1', 't2'], ['t1', 't2', 't3'])).toEqual({ photos: ['t1', 't2', 't3'] });
    expect(champsModifies(avant, avant, ['t1', 't2'], ['t1', 't2'])).toEqual({});
  });

  it("aperçu de la fiche pour l'équipe", () => {
    const a = annonceEquipe({ equipments: ['forage', 'inconnu'] });
    const melen: Quartier = { slug: 'melen', name: 'Melen', aliases: [], map: { x: 40, y: 52 }, parent: null, neighbors: [], stats: null };
    const yaounde: Ville = { slug: 'yaounde', name: 'Yaoundé', has_map: true, country: { code: 'CM', name: 'Cameroun' }, listings: 12 };
    const f = ficheApercu(a, melen, EQUIPEMENTS, yaounde);
    expect(f.ville).toEqual({ slug: 'yaounde', name: 'Yaoundé' });
    expect(f.publisher_info).toEqual({ kind: 'proprietaire', first_name: 'Brice', initial: 'T', member_since: '2026-03-10T09:00:00+01:00' });
    expect(f.quartier).toEqual({ slug: 'melen', name: 'Melen', status: 'valide', map: { x: 40, y: 52 } });
    // Toutes les photos de la version proposée ; la première est la couverture.
    expect(f.photos).toEqual(a.photos);
    expect(f.photo).toEqual(a.photos[0]);
    expect(f.equipments).toEqual([{ code: 'forage', label_fr: 'Forage', label_en: 'Borehole' }]);
    expect(f.entry).toEqual({ advance_months: 2, advance: 50000, deposit_months: 1, deposit: 25000, commission: null, total: 75000 });
    expect(f).toMatchObject({ reference: 'BN-4821', title: 'Chambre moderne', price_month: 25000, entry_total: 75000, commission: null, landmark: 'Derrière la pharmacie' });

    // Sans quartier connu ni nom de famille : le slug, pas de carte, pas d'initiale.
    const g = ficheApercu(annonceEquipe({ owner: { ...a.owner, last_name: '  ' }, photos: [] }), undefined, [], undefined);
    expect(g.quartier).toEqual({ slug: 'melen', name: 'melen', status: 'valide', map: null });
    // Sans la liste des villes : Yaoundé par son nom.
    expect(g.ville).toEqual({ slug: 'yaounde', name: 'Yaoundé' });

    // Un quartier tapé à Garoua, ville encore inconnue : le nom tapé, le statut, le slug de la ville.
    const h = ficheApercu(annonceEquipe({ ville: 'garoua', quartier: null, quartier_propose: 'Poumpoumré', quartier_status: 'propose' }), undefined, [], undefined);
    expect(h.quartier).toEqual({ slug: '', name: 'Poumpoumré', status: 'propose', map: null });
    expect(h.ville).toEqual({ slug: 'garoua', name: 'garoua' });
    expect(g.publisher_info.initial).toBeNull();
    expect(g.photo).toBeNull();
  });

  it('passer de les deux au mois vide les champs de la nuit', () => {
    const avant = modeleDepuisAnnonce(annonce());
    expect(champsModifies(avant, { ...avant, location: 'mois' }, [], [])).toEqual({ price_night: null, price_week: null, stay_deposit: null });
    expect(champsModifies(avant, { ...avant, location: 'nuit' }, [], [])).toEqual({ price_month: null, advance_months: null, deposit_months: null });
    // Un propriétaire devenu agent : sa commission part avec le reste.
    expect(champsModifies(avant, { ...avant, publisher: 'agent', agent_commission: 10000 }, [], [])).toEqual({
      publisher: 'agent',
      agent_commission: 10000,
    });
  });
});
