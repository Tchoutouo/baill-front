import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SITE_URL } from '../config';
import { Seo } from './seo.service';

const FICHE = { titre: 'Studio meublé lumineux', description: 'Bastos, 15 000 FCFA la nuit', chemin: '/annonce/BN-2317/studio-meuble-lumineux' };

function seo(locale = 'fr'): Seo {
  TestBed.configureTestingModule({
    providers: [
      { provide: SITE_URL, useValue: 'https://bailleurnet.com' },
      { provide: LOCALE_ID, useValue: locale },
    ],
  });
  return TestBed.inject(Seo);
}

function attribut(selecteur: string, nom = 'content'): string | null | undefined {
  return document.head.querySelector(selecteur)?.getAttribute(nom);
}

describe('Seo', () => {
  // La page de test garde son <head> d'un test à l'autre.
  beforeEach(() => {
    document.head.querySelectorAll('link[rel="canonical"], link[rel="alternate"], meta[name], meta[property]').forEach((e) => e.remove());
  });

  it('titre, description et canonical', () => {
    seo().definir(FICHE);
    expect(document.title).toBe('Studio meublé lumineux | BailleurNet');
    expect(attribut('meta[name="description"]')).toBe('Bastos, 15 000 FCFA la nuit');
    expect(attribut('link[rel="canonical"]', 'href')).toBe('https://bailleurnet.com/annonce/BN-2317/studio-meuble-lumineux');
  });

  it('alternates fr, en et x-default', () => {
    seo().definir(FICHE);
    expect(attribut('link[rel="alternate"][hreflang="fr"]', 'href')).toBe('https://bailleurnet.com/annonce/BN-2317/studio-meuble-lumineux');
    expect(attribut('link[rel="alternate"][hreflang="en"]', 'href')).toBe('https://bailleurnet.com/en/annonce/BN-2317/studio-meuble-lumineux');
    expect(attribut('link[rel="alternate"][hreflang="x-default"]', 'href')).toBe('https://bailleurnet.com/annonce/BN-2317/studio-meuble-lumineux');
  });

  it('en anglais, la canonical porte /en', () => {
    seo('en').definir(FICHE);
    expect(attribut('link[rel="canonical"]', 'href')).toBe('https://bailleurnet.com/en/annonce/BN-2317/studio-meuble-lumineux');
    expect(attribut('meta[property="og:locale"]')).toBe('en_GB');
  });

  it('noindex puis retour à la normale', () => {
    const service = seo();
    service.definir({ ...FICHE, indexer: false });
    expect(attribut('meta[name="robots"]')).toBe('noindex,follow');
    service.definir(FICHE);
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('aperçu de partage', () => {
    const service = seo();
    service.definir({ ...FICHE, image: 'https://api.bailleurnet.com/storage/p/1600.webp', type: 'article' });
    expect(attribut('meta[property="og:title"]')).toBe('Studio meublé lumineux');
    expect(attribut('meta[property="og:description"]')).toBe('Bastos, 15 000 FCFA la nuit');
    expect(attribut('meta[property="og:url"]')).toBe('https://bailleurnet.com/annonce/BN-2317/studio-meuble-lumineux');
    expect(attribut('meta[property="og:type"]')).toBe('article');
    expect(attribut('meta[property="og:site_name"]')).toBe('BailleurNet');
    expect(attribut('meta[property="og:locale"]')).toBe('fr_FR');
    expect(attribut('meta[property="og:image"]')).toBe('https://api.bailleurnet.com/storage/p/1600.webp');
    expect(attribut('meta[name="twitter:card"]')).toBe('summary_large_image');

    service.definir({ titre: 'Comment ça marche', chemin: '/comment-ca-marche' });
    expect(document.head.querySelector('meta[property="og:image"]')).toBeNull();
    expect(document.head.querySelector('meta[name="description"]')).toBeNull();
    expect(attribut('meta[property="og:type"]')).toBe('website');
    expect(attribut('meta[name="twitter:card"]')).toBe('summary');
  });

  it('pas de doublon', () => {
    const service = seo();
    service.definir(FICHE);
    service.definir({ titre: 'Melen', chemin: '/yaounde/melen' });
    expect(document.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(document.head.querySelectorAll('link[rel="alternate"]').length).toBe(3);
    expect(document.head.querySelectorAll('meta[property="og:title"]').length).toBe(1);
    expect(attribut('link[rel="canonical"]', 'href')).toBe('https://bailleurnet.com/yaounde/melen');
  });
});
