import { lectureFactice } from '../../testing/publication';
import { ModeleAnnonce, MODELE_VIDE } from './annonce-form';
import {
  appliquerLecture,
  equipementRemis,
  equipementRetire,
  Marques,
  MARQUES_VIDES,
  marquesVides,
  sansMarque,
  sansMarqueEquipement,
  sansMarquesEtape,
} from './lecture';

const modele = (changements: Partial<ModeleAnnonce> = {}): ModeleAnnonce => ({ ...MODELE_VIDE, equipments: [], ...changements });
const marques = (changements: Partial<Marques> = {}): Marques => ({ ...MARQUES_VIDES, ...changements });

describe('appliquerLecture', () => {
  it('remplit un modèle vide et marque chaque champ', () => {
    const r = appliquerLecture(
      modele(),
      lectureFactice({
        champs: {
          type: { valeur: 'studio', source: 'dit' },
          furnished: { valeur: true, source: 'vu' },
          price_night: { valeur: 25000, source: 'dit' },
          location: { valeur: 'nuit', source: 'dit' },
        },
      }),
      MARQUES_VIDES,
    );
    expect(r.modele).toMatchObject({ type: 'studio', furnished: true, price_night: 25000, location: 'nuit' });
    expect(r.marques.champs).toEqual({ type: 'dit', furnished: 'vu', price_night: 'dit', location: 'dit' });
    expect(r.remplis).toBe(4);
  });

  it('une ville nommée dans le message : la ville change, et le quartier lu avec elle', () => {
    const r = appliquerLecture(
      modele({ ville: 'yaounde', quartier: 'melen' }),
      lectureFactice({ champs: { ville: { valeur: 'douala', source: 'dit' }, quartier: { valeur: 'akwa', source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(r.modele).toMatchObject({ ville: 'douala', quartier: 'akwa', quartier_propose: null });
    expect(r.marques.champs).toEqual({ ville: 'dit', quartier: 'dit' });
    expect(r.remplis).toBe(2);
  });

  it('une autre ville sans quartier lu : le quartier repart vide, sa marque tombe, le nom tapé aussi', () => {
    const r = appliquerLecture(
      modele({ ville: 'yaounde', quartier: 'melen' }),
      lectureFactice({ champs: { ville: { valeur: 'douala', source: 'dit' } } }),
      marques({ champs: { quartier: 'dit' } }),
    );
    expect(r.modele).toMatchObject({ ville: 'douala', quartier: null, quartier_propose: null });
    expect(r.marques.champs).toEqual({ ville: 'dit' });
    expect(r.remplis).toBe(1);
    const tape = appliquerLecture(
      modele({ ville: 'yaounde', quartier: null, quartier_propose: 'Mvog Ada' }),
      lectureFactice({ champs: { ville: { valeur: 'garoua', source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(tape.modele).toMatchObject({ ville: 'garoua', quartier: null, quartier_propose: null });
  });

  it('la même ville : rien ne change, ni marque', () => {
    const r = appliquerLecture(
      modele({ ville: 'douala', quartier: 'akwa' }),
      lectureFactice({ champs: { ville: { valeur: 'douala', source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(r.modele).toMatchObject({ ville: 'douala', quartier: 'akwa' });
    expect(r.marques.champs).toEqual({});
    expect(r.remplis).toBe(0);
  });

  it('un quartier tapé par la personne n’est pas remplacé par un quartier lu', () => {
    const r = appliquerLecture(
      modele({ ville: 'douala', quartier: null, quartier_propose: 'Bonamoussadi' }),
      lectureFactice({ champs: { quartier: { valeur: 'akwa', source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(r.modele).toMatchObject({ quartier: null, quartier_propose: 'Bonamoussadi' });
    expect(r.remplis).toBe(0);
    // Un champ de nom ouvert mais vide : le quartier lu le remplace, le champ se referme.
    const vide = appliquerLecture(
      modele({ ville: 'douala', quartier: null, quartier_propose: '  ' }),
      lectureFactice({ champs: { quartier: { valeur: 'akwa', source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(vide.modele).toMatchObject({ quartier: 'akwa', quartier_propose: null });
  });

  it('ne remplace pas un champ modifié', () => {
    const r = appliquerLecture(modele({ type: 'chambre' }), lectureFactice({ champs: { type: { valeur: 'studio', source: 'dit' } } }), MARQUES_VIDES);
    expect(r.modele.type).toBe('chambre');
    expect(r.marques.champs.type).toBeUndefined();
    expect(r.remplis).toBe(0);
  });

  it('remplace un champ encore marqué', () => {
    const r = appliquerLecture(
      modele({ type: 'chambre' }),
      lectureFactice({ champs: { type: { valeur: 'studio', source: 'dit' } } }),
      marques({ champs: { type: 'propose' } }),
    );
    expect(r.modele.type).toBe('studio');
    expect(r.marques.champs.type).toBe('dit');
    expect(r.remplis).toBe(1);
  });

  it('le titre proposé automatiquement est libre', () => {
    const lecture = lectureFactice({ champs: { title: { valeur: 'Studio meublé climatisé', source: 'propose' } } });
    expect(appliquerLecture(modele({ title: 'Studio à Bastos' }), lecture, MARQUES_VIDES, 'Studio à Bastos').modele.title).toBe('Studio meublé climatisé');
    expect(appliquerLecture(modele({ title: 'Mon studio' }), lecture, MARQUES_VIDES, 'Studio à Bastos').modele.title).toBe('Mon studio');
  });

  it('les équipements marqués un par un', () => {
    const r = appliquerLecture(modele(), lectureFactice({ champs: { equipments: { valeur: ['climatisation', 'gardien'], source: 'vu' } } }), MARQUES_VIDES);
    expect(r.modele.equipments).toEqual(['climatisation', 'gardien']);
    expect(r.marques.equipements).toEqual({ climatisation: 'vu', gardien: 'vu' });
    expect(r.remplis).toBe(1);
  });

  it('un équipement coché à la main protège la liste', () => {
    const r = appliquerLecture(
      modele({ equipments: ['forage', 'climatisation'] }),
      lectureFactice({ champs: { equipments: { valeur: ['television'], source: 'vu' } } }),
      marques({ equipements: { climatisation: 'vu' } }),
    );
    expect(r.modele.equipments).toEqual(['forage', 'climatisation']);
    expect(r.marques.equipements).toEqual({ climatisation: 'vu' });
    expect(r.remplis).toBe(0);
  });

  it('des équipements tous encore marqués sont remplacés', () => {
    const r = appliquerLecture(
      modele({ equipments: ['climatisation'] }),
      lectureFactice({ champs: { equipments: { valeur: ['television'], source: 'dit' } } }),
      marques({ equipements: { climatisation: 'vu' } }),
    );
    expect(r.modele.equipments).toEqual(['television']);
    expect(r.marques.equipements).toEqual({ television: 'dit' });
  });

  it("un équipement décoché par la personne n'est pas recoché, le reste de la liste suit la lecture", () => {
    const r = appliquerLecture(
      modele({ equipments: ['television'] }),
      lectureFactice({ champs: { equipments: { valeur: ['climatisation', 'television', 'gardien'], source: 'vu' } } }),
      marques({ equipements: { television: 'vu' }, retires: ['climatisation'] }),
    );
    expect(r.modele.equipments).toEqual(['television', 'gardien']);
    expect(r.marques.equipements).toEqual({ television: 'vu', gardien: 'vu' });
    expect(r.marques.retires).toEqual(['climatisation']);
  });

  it('chaque équipement prend sa propre source quand le serveur la donne', () => {
    const r = appliquerLecture(
      modele(),
      lectureFactice({
        champs: { equipments: { valeur: ['gardien', 'climatisation'], source: 'vu', sources: { gardien: 'dit', climatisation: 'vu' } } },
      }),
      marques(),
    );
    expect(r.marques.equipements).toEqual({ gardien: 'dit', climatisation: 'vu' });
  });

  it("equipementRetire retient un code marqué que la personne décoche ; equipementRemis l'oublie", () => {
    const m = marques({ equipements: { wifi: 'vu', forage: 'dit' } });
    const retire = equipementRetire(m, 'wifi');
    expect(retire.equipements).toEqual({ forage: 'dit' });
    expect(retire.retires).toEqual(['wifi']);
    expect(equipementRetire(m, 'gardien').retires).toEqual([]);
    expect(marquesVides(marques({ retires: ['wifi'] }))).toBe(false);
    expect(sansMarquesEtape(retire, 4).retires).toEqual(['wifi']);
    expect(equipementRemis(retire, 'wifi').retires).toEqual([]);
  });

  it("un prix à la nuit pour un non-meublé n'est pas rempli", () => {
    const r = appliquerLecture(modele({ furnished: false }), lectureFactice({ champs: { price_night: { valeur: 25000, source: 'dit' } } }), MARQUES_VIDES);
    expect(r.modele.price_night).toBeNull();
    expect(r.marques.champs.price_night).toBeUndefined();
    expect(r.remplis).toBe(0);
  });

  it("une commission pour un propriétaire n'est pas remplie", () => {
    const r = appliquerLecture(
      modele({ publisher: 'proprietaire', furnished: false }),
      lectureFactice({ champs: { agent_commission: { valeur: 25000, source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(r.modele.agent_commission).toBeNull();
    expect(r.remplis).toBe(0);
  });

  it("un loyer au mois dit sans « meublé » est posé et compté : le formulaire le montrera au choix de « Non »", () => {
    const r = appliquerLecture(
      modele(),
      lectureFactice({ champs: { price_month: { valeur: 30000, source: 'dit' }, advance_months: { valeur: 3, source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(r.modele.price_month).toBe(30000);
    expect(r.modele.advance_months).toBe(3);
    expect(r.marques.champs.price_month).toBe('dit');
    expect(r.remplis).toBe(2);
  });

  it("une commission dite sans savoir qui publie est posée", () => {
    const r = appliquerLecture(modele(), lectureFactice({ champs: { agent_commission: { valeur: 30000, source: 'dit' } } }), MARQUES_VIDES);
    expect(r.modele.agent_commission).toBe(30000);
    expect(r.remplis).toBe(1);
  });

  it("un loyer au mois pour un meublé loué à la nuit n'est pas rempli", () => {
    const r = appliquerLecture(
      modele({ furnished: true, location: 'nuit' }),
      lectureFactice({ champs: { price_month: { valeur: 30000, source: 'dit' } } }),
      MARQUES_VIDES,
    );
    expect(r.modele.price_month).toBeNull();
    expect(r.remplis).toBe(0);
  });

  it("la façon de louer n'est pas remplie pour un non-meublé", () => {
    const r = appliquerLecture(modele({ furnished: false }), lectureFactice({ champs: { location: { valeur: 'nuit', source: 'propose' } } }), MARQUES_VIDES);
    expect(r.modele.location).toBeNull();
    expect(r.remplis).toBe(0);
  });

  it('les marques des champs absents de la lecture restent', () => {
    const r = appliquerLecture(
      modele({ quartier: 'bastos' }),
      lectureFactice({ champs: { type: { valeur: 'studio', source: 'dit' } } }),
      marques({ champs: { quartier: 'vu' }, couverture: 't1' }),
    );
    expect(r.marques).toEqual({ champs: { quartier: 'vu', type: 'dit' }, equipements: {}, couverture: 't1', retires: [] });
  });

  it("ne touche ni au modèle ni aux marques reçus", () => {
    const m = modele();
    const k = marques();
    appliquerLecture(m, lectureFactice({ champs: { type: { valeur: 'studio', source: 'dit' }, equipments: { valeur: ['wifi'], source: 'vu' } } }), k);
    expect(m).toEqual(modele());
    expect(k).toEqual(MARQUES_VIDES);
  });
});

describe('les marques', () => {
  const toutes = marques({
    champs: { type: 'dit', quartier: 'dit', price_month: 'dit', title: 'propose' },
    equipements: { wifi: 'vu', forage: 'dit' },
    couverture: 't1',
  });

  it('sansMarquesEtape', () => {
    expect(sansMarquesEtape(toutes, 1).champs).toEqual({ price_month: 'dit', title: 'propose' });
    expect(sansMarquesEtape(toutes, 2)).toEqual({ ...toutes, couverture: null });
    const etape4 = sansMarquesEtape(toutes, 4);
    expect(etape4.equipements).toEqual({});
    expect(etape4.champs).toEqual({ type: 'dit', quartier: 'dit', price_month: 'dit' });
  });

  it('sansMarqueEquipement retire seulement ce code', () => {
    expect(sansMarqueEquipement(toutes, 'wifi').equipements).toEqual({ forage: 'dit' });
  });

  it('sansMarque', () => {
    expect(sansMarque(toutes, 'type').champs).toEqual({ quartier: 'dit', price_month: 'dit', title: 'propose' });
    expect(sansMarque(toutes, 'equipments').equipements).toEqual({});
  });

  it('marquesVides', () => {
    expect(marquesVides(MARQUES_VIDES)).toBe(true);
    expect(marquesVides(marques({ couverture: 't1' }))).toBe(false);
    expect(marquesVides(marques({ equipements: { wifi: 'vu' } }))).toBe(false);
    expect(marquesVides(sansMarquesEtape(sansMarquesEtape(sansMarquesEtape(sansMarquesEtape(toutes, 1), 2), 3), 4))).toBe(true);
  });
});
