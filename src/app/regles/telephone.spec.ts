import { estMobile, masquerTelephone, normaliserTelephone, telephoneLisible, validerTelephone } from './telephone';

// Les cas de TelephoneTest dans le back : le même résultat que Telephone::normaliser.
describe('normaliserTelephone', () => {
  it('accepte les façons courantes de taper un numéro camerounais', () => {
    for (const saisie of ['6 99 12 34 56', '+237 699-12-34-56', '00237699123456', '237699123456', ' 699.12.34.56 ', '(699) 12 34 56']) {
      expect(normaliserTelephone(saisie), saisie).toBe('+237699123456');
    }
    expect(normaliserTelephone('222 23 45 67')).toBe('+237222234567');
  });

  it('refuse le reste', () => {
    for (const saisie of ['69912345', '+33612345678', 'abc', '', '   ', '+699123456', '0237699123456', '6 99 12 34 56 7', '(+237) 699 12 34 56']) {
      expect(normaliserTelephone(saisie), saisie).toBeNull();
    }
  });

  it('les espaces insécables, comme le back, ne sont pas des séparateurs', () => {
    expect(normaliserTelephone('6\u00a099\u00a012\u00a034\u00a056')).toBeNull();
  });
});

describe('estMobile', () => {
  it('9 chiffres commençant par 6', () => {
    expect(estMobile('+237699123456')).toBe(true);
    expect(estMobile('+237222234567')).toBe(false);
  });
});

describe('validerTelephone', () => {
  it('rien à dire pour une saisie vide ou valable', () => {
    expect(validerTelephone('', true)).toBeNull();
    expect(validerTelephone('6 99 12 34 56', true)).toBeNull();
    expect(validerTelephone('222 23 45 67', false)).toBeNull();
  });

  it('un numéro qui ne se lit pas', () => {
    expect(validerTelephone('69912345', false)).toBe('Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.');
  });

  it('un fixe là où il faut un mobile', () => {
    expect(validerTelephone('222 23 45 67', true)).toBe('Il faut un numéro de mobile (il commence par 6).');
  });
});

describe('masquerTelephone et telephoneLisible', () => {
  it('masque le milieu du numéro', () => {
    expect(masquerTelephone('+237677123456')).toBe('6•• •• •• 56');
  });

  it('écrit le numéro par groupes', () => {
    expect(telephoneLisible('+237699123456')).toBe('+237 6 99 12 34 56');
  });
});
