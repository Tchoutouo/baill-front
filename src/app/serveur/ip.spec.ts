import { ipVisiteur } from './ip';

describe('ipVisiteur', () => {
  it('retire le préfixe IPv6 des adresses IPv4', () => {
    expect(ipVisiteur('::ffff:41.202.1.1')).toBe('41.202.1.1');
  });

  it('garde une adresse IPv4 telle quelle', () => {
    expect(ipVisiteur('41.202.1.1')).toBe('41.202.1.1');
  });

  it('garde une vraie adresse IPv6', () => {
    expect(ipVisiteur('2001:db8::1')).toBe('2001:db8::1');
  });

  it('null quand il n’y a rien', () => {
    expect(ipVisiteur(undefined)).toBeNull();
    expect(ipVisiteur('')).toBeNull();
  });
});
