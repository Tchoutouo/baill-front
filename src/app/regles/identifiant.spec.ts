import { lireIdentifiant, messageIdentifiant } from './identifiant';

// Les cas d'IdentifiantTest dans le back : le même identifiant que App\Support\Identifiant::lire.
describe('lireIdentifiant', () => {
  it('un email, sans les espaces autour et en minuscules', () => {
    expect(lireIdentifiant(' Awa@Exemple.CM ')).toEqual({ type: 'email', valeur: 'awa@exemple.cm' });
  });

  it('un mobile camerounais, au format +237', () => {
    for (const saisie of ['6 99 12 34 56', '+237 699 12 34 56', '699123456']) {
      expect(lireIdentifiant(saisie), saisie).toEqual({ type: 'telephone', valeur: '+237699123456' });
    }
  });

  it('rien d\'autre : un fixe, un email incomplet, un mot, le vide', () => {
    for (const saisie of ['222 23 45 67', 'awa@', 'awa@exemple', 'bonjour', '', 'awa @exemple.cm', `${'a'.repeat(250)}@ex.cm`]) {
      expect(lireIdentifiant(saisie), saisie).toBeNull();
    }
  });
});

describe('messageIdentifiant', () => {
  it('vide, illisible, puis valable', () => {
    expect(messageIdentifiant('')).toBe('Indiquez votre email ou votre numéro.');
    expect(messageIdentifiant('   ')).toBe('Indiquez votre email ou votre numéro.');
    expect(messageIdentifiant('bonjour')).toBe('Indiquez un email ou un numéro camerounais.');
    expect(messageIdentifiant('awa@exemple.cm')).toBeNull();
    expect(messageIdentifiant('6 99 12 34 56')).toBeNull();
  });
});
