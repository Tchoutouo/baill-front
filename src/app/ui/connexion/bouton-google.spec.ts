import { TestBed } from '@angular/core/testing';
import { GoogleFactice } from '../../../testing/connexion';
import { BoutonGoogle } from './bouton-google';
import { GoogleIdentite } from './google';

const tic = () => new Promise((r) => setTimeout(r));

describe('BoutonGoogle', () => {
  let google: GoogleFactice;

  beforeEach(() => {
    google = new GoogleFactice();
  });

  async function creer() {
    TestBed.configureTestingModule({ providers: [{ provide: GoogleIdentite, useValue: google }] });
    const fixture = TestBed.createComponent(BoutonGoogle);
    const jetons: string[] = [];
    fixture.componentInstance.jeton.subscribe((j) => jetons.push(j));
    const stable = async () => {
      await fixture.whenStable();
      await tic();
      await fixture.whenStable();
    };
    await stable();
    return { fixture, jetons, stable, hote: fixture.nativeElement as HTMLElement };
  }

  it('visible quand Google a affiché le bouton', async () => {
    const { fixture, hote } = await creer();
    expect(fixture.componentInstance.visible()).toBe(true);
    expect(hote.classList.contains('visible')).toBe(true);
    expect(google.appels.length).toBe(1);
    expect(google.appels[0]).toEqual(expect.objectContaining({ texte: 'continue_with', langue: 'fr', largeur: expect.any(Number) }));
    expect(hote.contains(google.appels[0].cible)).toBe(true);
  });

  it('le jeton de la fenêtre Google est émis', async () => {
    const { jetons } = await creer();
    google.repondre('jeton-google');
    expect(jetons).toEqual(['jeton-google']);
  });

  it('Google indisponible : rien d’affiché', async () => {
    google.reponse = false;
    const { fixture, hote } = await creer();
    expect(fixture.componentInstance.visible()).toBe(false);
    expect(hote.classList.contains('visible')).toBe(false);
  });

  it('un autre texte refait le bouton', async () => {
    const { fixture, stable } = await creer();
    fixture.componentRef.setInput('texte', 'signup_with');
    await stable();
    expect(google.appels.map((a) => a.texte)).toEqual(['continue_with', 'signup_with']);
    expect(fixture.componentInstance.visible()).toBe(true);
  });
});
