import { lienAide, lienWhatsapp, messageWhatsapp, questionsContact, titreCourt } from './whatsapp';

describe('titreCourt', () => {
  it("jusqu'à la première virgule", () => {
    expect(titreCourt('Chambre moderne, douche interne')).toBe('Chambre moderne');
    expect(titreCourt('Studio meublé lumineux')).toBe('Studio meublé lumineux');
  });

  it('au-delà de 40 caractères, coupé à la dernière espace', () => {
    expect(titreCourt('Très grand appartement lumineux avec vue sur le lac municipal')).toBe('Très grand appartement lumineux avec vue…');
    expect(titreCourt('Appartementmeublétrèslumineuxetsécuriséàbastos')).toBe('Appartementmeublétrèslumineuxetsécuriséà…');
  });
});

describe('questionsContact', () => {
  it('au mois', () => {
    expect(questionsContact('mois')).toEqual([
      "L'eau et l'électricité sont-elles comprises\u00a0?",
      'Le prix se discute-t-il\u00a0?',
      'Puis-je visiter cette semaine\u00a0?',
    ]);
  });

  it('à la nuit', () => {
    expect(questionsContact('nuit')[2]).toBe('Peut-on arriver le soir\u00a0?');
  });
});

describe('messageWhatsapp', () => {
  const chambre = {
    prenom: 'Brice',
    titre: 'Chambre moderne, douche interne',
    quartier: 'Melen',
    reference: 'BN-4821',
    periode: 'mois' as const,
    arrivee: null,
    depart: null,
    questions: [],
  };
  const studio = { ...chambre, prenom: 'Nadine', titre: 'Studio meublé lumineux', quartier: 'Bastos', reference: 'BN-2317', periode: 'nuit' as const };

  it('au mois', () => {
    expect(messageWhatsapp(chambre, 'fr')).toBe(
      'Bonjour Brice, je vous contacte depuis BailleurNet pour «\u00a0Chambre moderne\u00a0» à Melen (réf. BN-4821). Le logement est-il toujours libre\u00a0? Quand puis-je le visiter\u00a0?',
    );
  });

  it('à la nuit, avec des dates', () => {
    expect(messageWhatsapp({ ...studio, arrivee: '2027-01-08', depart: '2027-01-11' }, 'fr')).toBe(
      "Bonjour Nadine, votre logement «\u00a0Studio meublé lumineux\u00a0» à Bastos (réf. BN-2317) est-il libre du 8 au 11 janvier\u00a0? Je l'ai vu sur BailleurNet.",
    );
  });

  it('à la nuit, sans dates', () => {
    expect(messageWhatsapp(studio, 'fr')).toBe(
      'Bonjour Nadine, je vous contacte depuis BailleurNet pour «\u00a0Studio meublé lumineux\u00a0» à Bastos (réf. BN-2317). Quelles sont vos disponibilités\u00a0?',
    );
  });

  it('les questions choisies à la fin', () => {
    const message = messageWhatsapp({ ...chambre, questions: ['Le prix se discute-t-il\u00a0?'] }, 'fr');
    expect(message.endsWith('Quand puis-je le visiter\u00a0? Le prix se discute-t-il\u00a0?')).toBe(true);
  });
});

describe('lienWhatsapp', () => {
  it('le numéro sans « + » et le message encodé', () => {
    expect(lienWhatsapp('+237699123456', 'Bonjour à vous')).toBe('https://wa.me/237699123456?text=Bonjour%20%C3%A0%20vous');
  });
});

describe('lienAide', () => {
  it("le numéro de l'aide réglé, écrit n'importe comment ; sinon pas de lien", () => {
    expect(lienAide('+237 699 00 00 00')).toBe('https://wa.me/237699000000');
    expect(lienAide('')).toBeNull();
    expect(lienAide('  ')).toBeNull();
  });
});
