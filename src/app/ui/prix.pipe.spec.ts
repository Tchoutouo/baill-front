import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PrixPipe } from './prix.pipe';

describe('PrixPipe', () => {
  it("écrit le prix dans la langue de l'app", () => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
    const pipe = TestBed.runInInjectionContext(() => new PrixPipe());
    expect(pipe.transform(100000)).toBe('100\u202f000\u00a0FCFA');
  });

  it("en anglais dans l'app anglaise", () => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'en' }] });
    const pipe = TestBed.runInInjectionContext(() => new PrixPipe());
    expect(pipe.transform(100000)).toBe('100,000\u00a0FCFA');
  });
});
