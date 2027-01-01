import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ErreurApi } from '../../api/erreurs';
import { Fiche, Periode } from '../../api/modeles';
import { Liens } from '../../commun/liens';
import { Contact, titreContact } from './contact';

const NBSP = '\u00a0';

function fiche(changes: Partial<Fiche> = {}): Fiche {
  return {
    reference: 'BN-2317',
    slug: 'studio-meuble-lumineux',
    title: 'Studio meublé lumineux',
    type: 'studio',
    furnished: true,
    publisher: 'proprietaire',
    ville: { slug: 'yaounde', name: 'Yaoundé' },
    quartier: { slug: 'bastos', name: 'Bastos', status: 'valide', map: null },
    photo: null,
    price_month: 25000,
    entry_total: 75000,
    commission: null,
    price_night: 15000,
    price_week: null,
    stay: null,
    published_at: null,
    confirmed_at: null,
    freshness_at: null,
    description: '',
    landmark: null,
    photos: [],
    equipments: [],
    entry: null,
    stay_deposit: null,
    publisher_info: { kind: 'proprietaire', first_name: 'Nadine', initial: 'M', member_since: null },
    ...changes,
  };
}

const DEBUT = `Bonjour Nadine, je vous contacte depuis BailleurNet pour «${NBSP}Studio meublé lumineux${NBSP}» à Bastos (réf. BN-2317).`;
const QUESTION_PRIX = `Le prix se discute-t-il${NBSP}?`;
const FENETRE = { nom: 'onglet' } as unknown as Window;

/** Laisse Angular rafraîchir la vue après un clic ou un événement. */
const tic = () => new Promise((r) => setTimeout(r));

describe('Contact', () => {
  let fixture: ComponentFixture<Contact>;
  let el: HTMLElement;
  let contact: ReturnType<typeof vi.fn<(ref: string, canal: 'whatsapp' | 'appel') => Observable<{ channel: string; phone: string }>>>;
  let liens: { ouvrirFenetre: ReturnType<typeof vi.fn>; aller: ReturnType<typeof vi.fn>; fermer: ReturnType<typeof vi.fn>; appeler: ReturnType<typeof vi.fn> };

  async function monter(f: Fiche = fiche(), periode: Periode = 'mois', dates: { arrivee: string; depart: string } | null = null) {
    contact = vi.fn((_ref: string, canal: 'whatsapp' | 'appel') => of({ channel: canal, phone: '+237699123456' }));
    liens = { ouvrirFenetre: vi.fn(() => FENETRE), aller: vi.fn(), fermer: vi.fn(), appeler: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: AnnoncesApi, useValue: { contact } },
        { provide: Liens, useValue: liens },
        { provide: LOCALE_ID, useValue: 'fr' },
      ],
    });
    fixture = TestBed.createComponent(Contact);
    fixture.componentRef.setInput('fiche', f);
    fixture.componentRef.setInput('periode', periode);
    fixture.componentRef.setInput('dates', dates);
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const zone = () => el.querySelector('textarea')!;
  function bouton(nom: string): HTMLButtonElement {
    // Seuls les blancs du gabarit sont réduits : les espaces insécables des questions restent.
    const b = [...el.querySelectorAll('button')].find((x) => x.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() === nom);
    if (!b) {
      throw new Error(`Pas de bouton « ${nom} »`);
    }
    return b;
  }
  async function cliquer(nom: string): Promise<void> {
    bouton(nom).click();
    await tic();
    await fixture.whenStable();
  }

  it('message prérempli, dans un champ nommé, 1000 caractères au plus', async () => {
    await monter();
    expect(zone().value.startsWith(DEBUT)).toBe(true);
    expect(zone().labels?.[0]?.textContent?.trim()).toBe('Votre message');
    expect(zone().maxLength).toBe(1000);
  });

  it("à la nuit, le message reprend les dates choisies", async () => {
    await monter(fiche(), 'nuit', { arrivee: '2027-01-08', depart: '2027-01-11' });
    expect(zone().value).toContain(`est-il libre du 8 au 11 janvier${NBSP}?`);
    expect(bouton(`Peut-on arriver le soir${NBSP}?`)).toBeTruthy();
  });

  it("une question cochée s'ajoute, puis se retire", async () => {
    await monter();
    const avant = zone().value;
    await cliquer(QUESTION_PRIX);
    expect(zone().value.endsWith(` ${QUESTION_PRIX}`)).toBe(true);
    expect(bouton(QUESTION_PRIX).getAttribute('aria-pressed')).toBe('true');
    await cliquer(QUESTION_PRIX);
    expect(zone().value).toBe(avant);
    expect(bouton(QUESTION_PRIX).getAttribute('aria-pressed')).toBe('false');
  });

  it('après une modification du texte, la question va à la fin, et se retire telle quelle', async () => {
    await monter();
    zone().value = 'Bonjour';
    zone().dispatchEvent(new Event('input'));
    await cliquer(QUESTION_PRIX);
    expect(zone().value).toBe(`Bonjour ${QUESTION_PRIX}`);
    await cliquer(QUESTION_PRIX);
    expect(zone().value).toBe('Bonjour');
  });

  it('Ouvrir WhatsApp : fenêtre ouverte avant la réponse, puis lien', async () => {
    await monter();
    const reponse = new Subject<{ channel: string; phone: string }>();
    contact.mockReturnValue(reponse);
    const message = zone().value;
    await cliquer('Ouvrir WhatsApp');
    expect(liens.ouvrirFenetre).toHaveBeenCalledTimes(1);
    expect(contact).toHaveBeenCalledWith('BN-2317', 'whatsapp');
    expect(liens.aller).not.toHaveBeenCalled();

    reponse.next({ channel: 'whatsapp', phone: '+237699123456' });
    reponse.complete();
    await tic();
    expect(liens.aller).toHaveBeenCalledWith(FENETRE, 'https://wa.me/237699123456?text=' + encodeURIComponent(message));
    expect(liens.fermer).not.toHaveBeenCalled();
  });

  it('échec : fenêtre refermée et message', async () => {
    await monter();
    contact.mockReturnValue(throwError(() => new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.')));
    await cliquer('Ouvrir WhatsApp');
    expect(liens.fermer).toHaveBeenCalledWith(FENETRE);
    expect(liens.aller).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe('Trop de demandes. Réessayez dans quelques minutes.');

    contact.mockReturnValue(throwError(() => new ErreurApi(0, 'reseau', 'Pas de réseau.')));
    await cliquer('Ouvrir WhatsApp');
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      "Le numéro n'a pas pu être obtenu. Vérifiez votre connexion, puis réessayez.",
    );
  });

  it('Appeler', async () => {
    await monter();
    await cliquer('Appeler');
    expect(contact).toHaveBeenCalledWith('BN-2317', 'appel');
    expect(liens.appeler).toHaveBeenCalledWith('+237699123456');
    expect(liens.ouvrirFenetre).not.toHaveBeenCalled();
    expect(el.querySelector('.numero')?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim()).toBe(`Numéro${NBSP}: +237 6 99 12 34 56`);
    expect(el.querySelector('.numero a')?.getAttribute('href')).toBe('tel:+237699123456');
  });

  it('un seul appel à la fois', async () => {
    await monter();
    contact.mockReturnValue(new Subject());
    await cliquer('Ouvrir WhatsApp');
    await cliquer('Ouvrir WhatsApp');
    await cliquer('Appeler');
    expect(contact).toHaveBeenCalledTimes(1);
  });

  it.each([
    [fiche(), 'Contacter Nadine'],
    [fiche({ publisher_info: { kind: 'proprietaire', first_name: null, initial: null, member_since: null } }), 'Contacter le propriétaire'],
    [fiche({ publisher: 'agent', publisher_info: { kind: 'agent', first_name: null, initial: null, member_since: null } }), "Contacter l'agent"],
  ])('titre : %#', (f, attendu) => {
    expect(titreContact(f)).toBe(attendu);
  });

  it('sans prénom, le message salue sans nom', async () => {
    await monter(fiche({ publisher_info: { kind: 'proprietaire', first_name: null, initial: null, member_since: null } }));
    expect(zone().value.startsWith('Bonjour, je vous contacte depuis BailleurNet')).toBe(true);
  });
});
