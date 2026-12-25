import { LOCALE_ID, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FABRIQUE_RECONNAISSANCE, VoixService } from './voix.service';

class FausseReconnaissance {
  static derniere: FausseReconnaissance | null = null;
  lang = '';
  interimResults = false;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  demarree = false;
  arretee = false;
  annulee = false;

  constructor() {
    FausseReconnaissance.derniere = this;
  }
  start(): void {
    this.demarree = true;
  }
  stop(): void {
    this.arretee = true;
    this.onend?.();
  }
  abort(): void {
    this.annulee = true;
  }
  /** Ce que dit le navigateur : chaque résultat, avec sa meilleure transcription en premier. */
  entendre(...morceaux: string[]): void {
    this.onresult?.({ results: morceaux.map((t) => [{ transcript: t }]) });
  }
}

function voix(fabrique: unknown, locale = 'fr', plateforme = 'browser'): VoixService {
  TestBed.configureTestingModule({
    providers: [
      { provide: FABRIQUE_RECONNAISSANCE, useValue: fabrique },
      { provide: LOCALE_ID, useValue: locale },
      { provide: PLATFORM_ID, useValue: plateforme },
    ],
  });
  return TestBed.inject(VoixService);
}

describe('VoixService', () => {
  beforeEach(() => (FausseReconnaissance.derniere = null));

  it('indisponible sans reconnaissance vocale', () => {
    const service = voix(null);
    TestBed.tick();
    expect(service.disponible()).toBe(false);
  });

  it('disponible seulement après le premier rendu, dans le navigateur', () => {
    const service = voix(FausseReconnaissance);
    expect(service.disponible()).toBe(false);
    TestBed.tick();
    expect(service.disponible()).toBe(true);
  });

  it('jamais sur le serveur', () => {
    const service = voix(FausseReconnaissance, 'fr', 'server');
    TestBed.tick();
    expect(service.disponible()).toBe(false);
  });

  it('dicte en français, au fil de la dictée', () => {
    const service = voix(FausseReconnaissance);
    const textes: string[] = [];
    let termine = false;
    service.ecouter().subscribe({ next: (t) => textes.push(t), complete: () => (termine = true) });
    const r = FausseReconnaissance.derniere!;
    expect(r.lang).toBe('fr-FR');
    expect(r.interimResults).toBe(true);
    expect(r.demarree).toBe(true);

    r.entendre('studio');
    r.entendre('studio', ' à Bastos');
    expect(textes).toEqual(['studio', 'studio à Bastos']);
    r.onend?.();
    expect(termine).toBe(true);
  });

  it("en anglais dans l'app anglaise", () => {
    voix(FausseReconnaissance, 'en').ecouter().subscribe();
    expect(FausseReconnaissance.derniere!.lang).toBe('en-GB');
  });

  it('arrêter termine la dictée', () => {
    const service = voix(FausseReconnaissance);
    let termine = false;
    service.ecouter().subscribe({ complete: () => (termine = true) });
    service.arreter();
    expect(FausseReconnaissance.derniere!.arretee).toBe(true);
    expect(termine).toBe(true);
  });

  it('une erreur du micro termine la dictée en erreur', () => {
    const service = voix(FausseReconnaissance);
    let erreur: unknown = null;
    service.ecouter().subscribe({ error: (e) => (erreur = e) });
    FausseReconnaissance.derniere!.onerror?.({ error: 'not-allowed' });
    expect(erreur).toBeInstanceOf(Error);
  });

  it('se désabonner coupe le micro', () => {
    const service = voix(FausseReconnaissance);
    service.ecouter().subscribe().unsubscribe();
    expect(FausseReconnaissance.derniere!.annulee).toBe(true);
  });
});
