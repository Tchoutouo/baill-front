import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ErreurApi } from '../../api/erreurs';
import { Carte } from '../../api/modeles';
import { FavorisService } from '../../commun/favoris.service';
import { SITE_URL } from '../../config';
import { Favoris } from './favoris';

function carte(n: number, prixMois: number | null): Carte {
  return {
    reference: `BN-${n}`,
    slug: `annonce-${n}`,
    title: `Annonce ${n}`,
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'bastos', name: 'Bastos', status: 'valide' },
    photo: null,
    price_month: prixMois,
    entry_total: prixMois === null ? null : prixMois * 3,
    commission: null,
    price_night: prixMois === null ? 15000 : null,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
  };
}

/** Laisse Angular rafraîchir la vue après un clic ou un événement. */
const tic = () => new Promise((r) => setTimeout(r));

describe('Favoris', () => {
  let fixture: ComponentFixture<Favoris>;
  let el: HTMLElement;
  let lot: ReturnType<typeof vi.fn<(refs: string[]) => Observable<Carte[]>>>;

  async function monter(refs: string[], reponse: Observable<Carte[]>): Promise<void> {
    localStorage.setItem('bn.favoris', JSON.stringify(refs));
    lot = vi.fn((_refs: string[]) => reponse);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AnnoncesApi, useValue: { lot } },
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: SITE_URL, useValue: 'https://bailleurnet.com' },
      ],
    });
    fixture = TestBed.createComponent(Favoris);
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  /** Le texte d'un élément, espaces ordinaires regroupés ; les espaces insécables restent. */
  const texte = (s: string) => el.querySelector(s)?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';
  const refs = () => TestBed.inject(FavorisService).refs();

  beforeEach(() => localStorage.clear());

  it('liste les favoris en ligne et retire les autres', async () => {
    await monter(['BN-1', 'BN-2', 'BN-3'], of([carte(1, 25000), carte(3, null)]));
    expect(texte('h1')).toBe('Mes favoris');
    expect(lot).toHaveBeenCalledWith(['BN-1', 'BN-2', 'BN-3']);
    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(2);
    expect([...el.querySelectorAll('bn-carte-annonce .k-price')].map((p) => p.textContent?.replace(/\s+/g, ' ').trim().split(' ').slice(-2).join(' '))).toEqual([
      'par mois',
      'par nuit',
    ]);
    expect(refs()).toEqual(['BN-1', 'BN-3']);
    expect(texte('.retires')).toBe("1 annonce n'est plus en ligne\u00a0: elle a été retirée de vos favoris.");
  });

  it('les favoris mélangent les villes : chaque carte dit « Quartier, Ville »', async () => {
    const douala: Carte = { ...carte(3, 40000), ville: { slug: 'douala', name: 'Douala' }, quartier: { slug: 'akwa', name: 'Akwa', status: 'valide' } };
    await monter(['BN-1', 'BN-3'], of([carte(1, 30000), douala]));
    expect([...el.querySelectorAll('bn-carte-annonce .k-meta')].map((m) => m.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Bastos, Yaoundé Propriétaire',
      'Akwa, Douala Propriétaire',
    ]);
  });

  it('plusieurs retirées : le message passe au pluriel', async () => {
    await monter(['BN-1', 'BN-2', 'BN-3'], of([carte(1, 25000)]));
    expect(texte('.retires')).toBe('2 annonces ne sont plus en ligne\u00a0: elles ont été retirées de vos favoris.');
  });

  it("toutes retirées : le message reste au-dessus de la page vide", async () => {
    await monter(['BN-1', 'BN-2'], of([]));
    expect(refs()).toEqual([]);
    expect(texte('.retires')).toBe('2 annonces ne sont plus en ligne\u00a0: elles ont été retirées de vos favoris.');
    expect(texte('.aucune')).toContain("Vous n'avez pas encore de favori.");
  });

  it('aucun favori : aucun appel', async () => {
    await monter([], of([]));
    expect(lot).not.toHaveBeenCalled();
    expect(texte('.aucune')).toContain("Vous n'avez pas encore de favori.");
    expect(texte('.aucune')).toContain("Touchez le cœur d'une annonce pour la retrouver ici.");
    expect(el.querySelector('.aucune a')?.getAttribute('href')).toBe('/recherche');
    expect(el.querySelector('.aucune a')?.textContent?.trim()).toBe('Voir les annonces');
  });

  it('aucun favori : « Voir les annonces » mène à la ville retenue', async () => {
    localStorage.setItem('bn.ville', JSON.stringify('douala'));
    await monter([], of([]));
    expect(el.querySelector('.aucune a')?.getAttribute('href')).toBe('/recherche?ville=douala');
  });

  it('API arrêtée : la liste est gardée', async () => {
    await monter(['BN-1', 'BN-2'], throwError(() => new ErreurApi(0, 'reseau', 'Pas de réseau.')));
    expect(refs()).toEqual(['BN-1', 'BN-2']);
    expect(texte('.panne')).toContain("Vos favoris ne peuvent pas s'afficher sans connexion.");
    expect(el.querySelector('.retires')).toBeNull();
  });

  it('le cœur retiré sur la page : la carte reste, cœur vide, et se remet en favori', async () => {
    await monter(['BN-1', 'BN-3'], of([carte(1, 25000), carte(3, null)]));
    const coeur = () => el.querySelector<HTMLButtonElement>('bn-carte-annonce button.fav')!;
    coeur().click();
    await tic();
    await fixture.whenStable();
    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(2);
    expect(coeur().getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement === coeur() || document.activeElement === document.body).toBe(true);
    expect(refs()).toEqual(['BN-3']);
    coeur().click();
    await tic();
    await fixture.whenStable();
    expect(refs()).toEqual(['BN-1', 'BN-3']);
    expect(lot).toHaveBeenCalledTimes(1);
  });

  it('dernier cœur retiré : les cartes restent jusqu\'à la prochaine visite', async () => {
    await monter(['BN-1'], of([carte(1, 25000)]));
    el.querySelector<HTMLButtonElement>('bn-carte-annonce button.fav')!.click();
    await tic();
    await fixture.whenStable();
    expect(refs()).toEqual([]);
    expect(el.querySelectorAll('bn-carte-annonce').length).toBe(1);
    expect(el.querySelector('.aucune')).toBeNull();
  });

  it('page non indexée', async () => {
    await monter([], of([]));
    expect(TestBed.inject(Title).getTitle()).toBe('Mes favoris | BailleurNet');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex,follow');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://bailleurnet.com/favoris');
  });
});
