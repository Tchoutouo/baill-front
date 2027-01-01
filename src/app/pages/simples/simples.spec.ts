import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { SITE_URL } from '../../config';
import { CommentCaMarche } from './comment-ca-marche';
import { Conditions } from './conditions';
import { Confidentialite } from './confidentialite';

/** Le texte d'un élément, espaces ordinaires regroupés ; les espaces insécables restent. */
const texte = (el: Element | null | undefined) => el?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';

const PROVISOIRE = "Texte provisoire\u00a0: la version définitive sera fournie par l'équipe.";

describe('Pages simples', () => {
  function monter(type: Type<unknown>): HTMLElement {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: SITE_URL, useValue: 'https://bailleurnet.com' }] });
    const fixture = TestBed.createComponent(type);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function seo(): { titre: string; robots: string | null; canonical: string | null } {
    return {
      titre: TestBed.inject(Title).getTitle(),
      robots: TestBed.inject(Meta).getTag('name="robots"')?.content ?? null,
      canonical: document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    };
  }

  it("comment ça marche : six sections, et l'ancre #signaler", () => {
    const el = monter(CommentCaMarche);
    expect(texte(el.querySelector('h1'))).toBe('Comment ça marche');
    expect([...el.querySelectorAll('h2')].map(texte)).toEqual([
      'Chercher',
      'Le vrai prix',
      'Contacter',
      'La visite est toujours gratuite',
      'Signaler une annonce',
      'Publier une annonce',
    ]);
    const signaler = el.querySelector('#signaler');
    expect(texte(signaler?.querySelector('h2'))).toBe('Signaler une annonce');
    expect(texte(signaler)).toContain(
      "Notre équipe regarde chaque signalement, ceux pour une visite payante en premier, et masque ou retire l'annonce si besoin.",
    );
    expect(texte(el)).toContain('par exemple «\u00a0chambre à Melen, moins de 40\u202f000 par mois\u00a0».');
    expect(texte(el)).toContain('Tous les 14\u00a0jours, un SMS vous demande si le logement est toujours libre.');
    expect(seo()).toEqual({ titre: 'Comment ça marche | BailleurNet', robots: null, canonical: 'https://bailleurnet.com/comment-ca-marche' });
  });

  it('conditions : encadré provisoire et règles', () => {
    const el = monter(Conditions);
    expect(texte(el.querySelector('h1'))).toBe("Conditions d'utilisation");
    expect(texte(el.querySelector('.provisoire'))).toBe(PROVISOIRE);
    const tout = texte(el);
    expect(tout).toContain('BailleurNet aide à trouver un logement à louer au Cameroun, au mois ou à la nuit');
    expect(tout).toContain('Chaque annonce est relue par notre équipe avant sa mise en ligne.');
    expect(tout).toContain("Il est interdit de demander de l'argent pour une visite.");
    expect(tout).toContain('Un seul compte par numéro de téléphone, vérifié par SMS.');
    expect(tout).toContain('Notre équipe peut masquer ou retirer une annonce, et bloquer un compte');
    expect(seo()).toEqual({ titre: "Conditions d'utilisation | BailleurNet", robots: null, canonical: 'https://bailleurnet.com/conditions' });
  });

  it("la confidentialité nomme le service d'IA", () => {
    const el = monter(Confidentialite);
    const titres = [...el.querySelectorAll('h2')].map((h) => texte(h));
    expect(titres.indexOf("L'aide à la publication")).toBe(titres.indexOf('La dictée') + 1);
    const tout = texte(el);
    expect(tout).toContain('vos photos et votre message sont envoyés à OpenAI');
    expect(tout).toContain('OpenAI ne se sert pas de ces données pour entraîner ses modèles.');
    expect(tout).toContain('Nos journaux ne gardent ni votre message, ni l\'enregistrement, ni sa transcription.');
  });

  it('la confidentialité parle de la dictée', () => {
    const el = monter(Confidentialite);
    expect(texte(el.querySelector('h1'))).toBe('Confidentialité');
    expect(texte(el.querySelector('.provisoire'))).toBe(PROVISOIRE);
    const tout = texte(el);
    expect(tout).toContain('Sur Chrome, la dictée est traitée par un service de Google.');
    expect(tout).toContain('pendant 90\u00a0jours, sans adresse IP');
    expect(tout).toContain('sans leur position GPS');
    expect(tout).toContain('Un seul cookie, celui de la session');
    expect(seo()).toEqual({ titre: 'Confidentialité | BailleurNet', robots: null, canonical: 'https://bailleurnet.com/confidentialite' });
  });
});
