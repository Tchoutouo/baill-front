import { contactLisible, nomComplet } from './commun';

describe('contactLisible', () => {
  it('le numéro lisible, sinon l\'email, sinon un tiret', () => {
    expect(contactLisible({ phone: '+237699123456' })).toBe('+237 6 99 12 34 56');
    expect(contactLisible({ phone: '+237699123456', email: 'awa@exemple.cm' })).toBe('+237 6 99 12 34 56');
    expect(contactLisible({ phone: null, email: 'awa@exemple.cm' })).toBe('awa@exemple.cm');
    expect(contactLisible({ phone: null, email: null })).toBe('—');
    expect(contactLisible({ phone: null })).toBe('—');
  });
});

describe('nomComplet', () => {
  it('sans nom, le contact', () => {
    expect(nomComplet({ first_name: 'Awa', last_name: 'Ngono', phone: null, email: 'awa@exemple.cm' })).toBe('Awa Ngono');
    expect(nomComplet({ first_name: null, last_name: null, phone: null, email: 'awa@exemple.cm' })).toBe('awa@exemple.cm');
    expect(nomComplet({ first_name: ' ', last_name: '', phone: '+237699123456' })).toBe('+237 6 99 12 34 56');
  });
});
