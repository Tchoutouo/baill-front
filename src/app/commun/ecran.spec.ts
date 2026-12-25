import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EcranService } from './ecran';

describe('EcranService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('faux sur le serveur, sans interroger matchMedia', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia');
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });

    expect(TestBed.inject(EcranService).large()).toBe(false);
    expect(matchMedia).not.toHaveBeenCalled();
  });

  it('suit matchMedia (min-width: 900px), puis ses changements', () => {
    let ecouteur: ((e: { matches: boolean }) => void) | undefined;
    const requete = {
      matches: true,
      addEventListener: vi.fn((_type: string, f: (e: { matches: boolean }) => void) => (ecouteur = f)),
      removeEventListener: vi.fn(),
    };
    const matchMedia = vi.spyOn(window, 'matchMedia').mockReturnValue(requete as unknown as MediaQueryList);

    const ecran = TestBed.inject(EcranService);

    expect(matchMedia).toHaveBeenCalledWith('(min-width: 900px)');
    expect(ecran.large()).toBe(true);
    ecouteur!({ matches: false });
    expect(ecran.large()).toBe(false);

    TestBed.resetTestingModule();
    expect(requete.removeEventListener).toHaveBeenCalledWith('change', ecouteur);
  });
});
