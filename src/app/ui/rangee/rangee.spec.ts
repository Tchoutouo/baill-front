import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Carte } from '../../api/modeles';
import { Rangee } from './rangee';

function carte(n: number): Carte {
  return {
    reference: `BN-${n}`,
    slug: `studio-${n}`,
    title: `Studio ${n}`,
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    quartier: { slug: 'bastos', name: 'Bastos' },
    photo: null,
    price_month: null,
    entry_total: null,
    commission: null,
    price_night: 15000,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}

async function monter(annonces: Carte[], minimum?: number): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture = TestBed.createComponent(Rangee);
  fixture.componentRef.setInput('titre', 'Meublés à la nuit');
  fixture.componentRef.setInput('lien', '/recherche');
  fixture.componentRef.setInput('parametres', { periode: 'nuit' });
  fixture.componentRef.setInput('annonces', annonces);
  fixture.componentRef.setInput('periode', 'nuit');
  if (minimum !== undefined) {
    fixture.componentRef.setInput('minimum', minimum);
  }
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('Rangee', () => {
  it('masquée sous 3 annonces', async () => {
    const e = await monter([carte(1), carte(2)]);
    expect(e.querySelector('h2')).toBeNull();
    expect(e.querySelectorAll('bn-carte-annonce').length).toBe(0);
  });

  it('à partir de 3 : le titre, les cartes et « Tout voir »', async () => {
    const e = await monter([carte(1), carte(2), carte(3)]);
    expect(e.querySelector('h2')?.textContent?.trim()).toBe('Meublés à la nuit');
    expect(e.querySelectorAll('li bn-carte-annonce').length).toBe(3);
    const toutVoir = e.querySelector<HTMLAnchorElement>('a.tout-voir')!;
    expect(toutVoir.getAttribute('href')).toBe('/recherche?periode=nuit');
    // Le lien dit quelle rangée il ouvre, pour les lecteurs d'écran.
    expect(toutVoir.textContent?.replace(/\s+/g, ' ').trim()).toBe('Tout voir : Meublés à la nuit');
    expect(toutVoir.querySelector('.visuellement-cache')).not.toBeNull();
  });

  it('un autre minimum', async () => {
    const e = await monter([carte(1)], 1);
    expect(e.querySelectorAll('bn-carte-annonce').length).toBe(1);
  });
});
