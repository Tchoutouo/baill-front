import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessagesService } from './messages.service';

describe('MessagesService', () => {
  afterEach(() => vi.useRealTimers());

  it('un message disparaît après sa durée', () => {
    vi.useFakeTimers();
    const service = TestBed.inject(MessagesService);

    service.afficher('Lien copié');
    expect(service.messages()).toEqual([{ id: 1, texte: 'Lien copié', type: 'info' }]);

    vi.advanceTimersByTime(3999);
    expect(service.messages().length).toBe(1);
    vi.advanceTimersByTime(1);
    expect(service.messages()).toEqual([]);
  });

  it('rien sur le serveur : aucun minuteur ne retient le rendu', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const service = TestBed.inject(MessagesService);

    service.afficher('Lien copié', 'erreur');

    expect(service.messages()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
