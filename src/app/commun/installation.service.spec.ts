import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InstallationService } from './installation.service';

const JOUR = 24 * 60 * 60 * 1000;
const J = new Date('2027-01-08T09:00:00+01:00').getTime();

/** L'événement qu'envoie Chrome sur Android quand le site peut être installé. */
function invite(outcome: 'accepted' | 'dismissed') {
  const evenement = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(async () => undefined);
  Object.assign(evenement, { prompt, userChoice: Promise.resolve({ outcome, platform: 'web' }) });
  return { evenement, prompt };
}

/** Change une propriété de navigator le temps d'un test (userAgent et platform sont des accesseurs du prototype). */
function simuler(proprietes: Record<string, unknown>): void {
  for (const [nom, valeur] of Object.entries(proprietes)) {
    Object.defineProperty(navigator, nom, { configurable: true, get: () => valeur });
  }
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const IPAD_EN_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

describe('InstallationService', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    for (const nom of ['userAgent', 'platform', 'maxTouchPoints', 'standalone']) {
      Reflect.deleteProperty(navigator, nom);
    }
    localStorage.clear();
  });

  it("garde l'invite d'Android", async () => {
    const service = TestBed.inject(InstallationService);
    expect(service.invite()).toBe(false);

    const { evenement, prompt } = invite('accepted');
    window.dispatchEvent(evenement);
    expect(evenement.defaultPrevented).toBe(true);
    expect(service.invite()).toBe(true);

    await expect(service.installer()).resolves.toBe('accepted');
    expect(prompt).toHaveBeenCalledTimes(1);
    // Une invite ne sert qu'une fois.
    expect(service.invite()).toBe(false);
    await expect(service.installer()).resolves.toBeNull();
  });

  it('invite refusée : « dismissed »', async () => {
    const service = TestBed.inject(InstallationService);
    window.dispatchEvent(invite('dismissed').evenement);
    await expect(service.installer()).resolves.toBe('dismissed');
    expect(service.invite()).toBe(false);
  });

  it("l'app installée : l'invite disparaît", () => {
    const service = TestBed.inject(InstallationService);
    window.dispatchEvent(invite('accepted').evenement);
    window.dispatchEvent(new Event('appinstalled'));
    expect(service.invite()).toBe(false);
  });

  it('masquée 30 jours', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(J);
    const service = TestBed.inject(InstallationService);
    expect(service.masquee()).toBe(false);
    service.masquer();
    expect(service.masquee()).toBe(true);

    // Les visites suivantes relisent la date gardée dans bn.installer.
    TestBed.resetTestingModule();
    vi.setSystemTime(J + 29 * JOUR);
    expect(TestBed.inject(InstallationService).masquee()).toBe(true);

    TestBed.resetTestingModule();
    vi.setSystemTime(J + 31 * JOUR);
    expect(TestBed.inject(InstallationService).masquee()).toBe(false);
  });

  it('date gardée illisible : la carte revient', () => {
    localStorage.setItem('bn.installer', JSON.stringify({ masqueeLe: 'demain' }));
    expect(TestBed.inject(InstallationService).masquee()).toBe(false);
  });

  it('iPhone et iPad, y compris un iPad qui se présente comme un Mac', () => {
    simuler({ userAgent: IPHONE });
    expect(TestBed.inject(InstallationService).estIos).toBe(true);

    TestBed.resetTestingModule();
    simuler({ userAgent: IPAD_EN_MAC, platform: 'MacIntel', maxTouchPoints: 5 });
    expect(TestBed.inject(InstallationService).estIos).toBe(true);

    TestBed.resetTestingModule();
    simuler({ userAgent: IPAD_EN_MAC, platform: 'MacIntel', maxTouchPoints: 0 });
    expect(TestBed.inject(InstallationService).estIos).toBe(false);

    TestBed.resetTestingModule();
    simuler({ userAgent: ANDROID, platform: 'Linux armv81', maxTouchPoints: 5 });
    expect(TestBed.inject(InstallationService).estIos).toBe(false);
  });

  it('déjà installée : ouverte en mode application, ou depuis l’écran d’accueil sur iPhone', () => {
    expect(TestBed.inject(InstallationService).estInstallee).toBe(false);

    TestBed.resetTestingModule();
    vi.stubGlobal('matchMedia', (requete: string) => ({ matches: requete === '(display-mode: standalone)' }));
    expect(TestBed.inject(InstallationService).estInstallee).toBe(true);

    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    simuler({ standalone: true });
    expect(TestBed.inject(InstallationService).estInstallee).toBe(true);
  });

  it('sur le serveur : ni invite, ni iPhone, ni écouteur', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    simuler({ userAgent: IPHONE });
    const service = TestBed.inject(InstallationService);
    const { evenement } = invite('accepted');
    window.dispatchEvent(evenement);
    expect(evenement.defaultPrevented).toBe(false);
    expect(service.invite()).toBe(false);
    expect(service.estIos).toBe(false);
    expect(service.estInstallee).toBe(false);
  });
});
