import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { PublicationApi } from '../../api/publication.api';
import { publicationFactice } from '../../../testing/publication';
import { EnregistreurVoix } from './enregistreur-voix';
import { MICRO, Micro, PriseDeSon } from './micro';

const tic = () => new Promise((r) => setTimeout(r));
const SON = new Blob(['son'], { type: 'audio/webm' });

@Component({
  imports: [EnregistreurVoix],
  template: `@if (affiche()) {<bn-enregistreur-voix (texte)="recu.push($event)" (occupe)="occupe.push($event)" (perdue)="perdue = perdue + 1" />}`,
})
class Hote {
  readonly affiche = signal(true);
  readonly recu: string[] = [];
  readonly occupe: boolean[] = [];
  perdue = 0;
}

describe('EnregistreurVoix', () => {
  let fixture: ComponentFixture<Hote>;
  let el: HTMLElement;
  let api: ReturnType<typeof publicationFactice>;
  let prise: { arreter: ReturnType<typeof vi.fn<PriseDeSon['arreter']>>; annuler: ReturnType<typeof vi.fn<PriseDeSon['annuler']>> };
  let micro: { ouvrir: ReturnType<typeof vi.fn<Micro['ouvrir']>> };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    api = publicationFactice();
    api.transcrire.mockReturnValue(of('Studio à Bastos'));
    prise = { arreter: vi.fn(async () => SON), annuler: vi.fn() };
    micro = { ouvrir: vi.fn(async () => prise) };
  });

  afterEach(() => vi.useRealTimers());

  async function creer(avecMicro: Micro | null = micro): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: PublicationApi, useValue: api },
        { provide: MICRO, useValue: avecMicro },
      ],
    });
    fixture = TestBed.createComponent(Hote);
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }
  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const bouton = () => el.querySelector<HTMLButtonElement>('bn-enregistreur-voix button');
  const compteur = () => propre(el.querySelector('[role="timer"]')?.textContent);
  const annonce = () => propre(el.querySelector('[aria-live="polite"]')?.textContent);
  const alerte = () => propre(el.querySelector('[role="alert"]')?.textContent);
  async function appuyer(): Promise<void> {
    bouton()?.click();
    await stable();
  }
  async function attendre(secondes: number): Promise<void> {
    vi.advanceTimersByTime(secondes * 1000);
    await stable();
  }

  it("sans micro, rien ne s'affiche", async () => {
    await creer(null);
    expect(bouton()).toBeNull();
  });

  it('appuyer démarre, appuyer de nouveau envoie', async () => {
    await creer();
    expect(propre(bouton()?.textContent)).toBe('Décrire à voix haute');
    // Le libellé dit déjà l'état : pas d'aria-pressed en plus.
    expect(bouton()?.hasAttribute('aria-pressed')).toBe(false);
    await appuyer();
    expect(micro.ouvrir).toHaveBeenCalledTimes(1);
    expect(bouton()?.hasAttribute('aria-pressed')).toBe(false);
    expect(propre(bouton()?.textContent)).toBe("Arrêter l'enregistrement");
    expect(compteur()).toBe('0:00 / 2:00');
    await attendre(12);
    expect(compteur()).toBe('0:12 / 2:00');
    await appuyer();
    expect(prise.arreter).toHaveBeenCalledTimes(1);
    expect(api.transcrire).toHaveBeenCalledWith(SON, 12);
    expect(fixture.componentInstance.recu).toEqual(['Studio à Bastos']);
    expect(compteur()).toBe('');
  });

  it("pendant la transcription, le texte se voit et l'enregistreur se dit occupé", async () => {
    const reponse = new Subject<string>();
    api.transcrire.mockReturnValue(reponse);
    await creer();
    await appuyer();
    await attendre(3);
    await appuyer();
    expect(propre(el.querySelector('.ecrit')?.textContent)).toBe('On écrit ce que vous avez dit…');
    expect(fixture.componentInstance.occupe).toEqual([true]);
    reponse.next('Studio à Bastos');
    reponse.complete();
    await stable();
    expect(el.querySelector('.ecrit')).toBeNull();
    expect(fixture.componentInstance.occupe).toEqual([true, false]);
  });

  it("une transcription en échec libère aussi l'enregistreur", async () => {
    api.transcrire.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502, error: { code: 'transcription_echouee', message: 'x' } })));
    await creer();
    await appuyer();
    await attendre(2);
    await appuyer();
    expect(fixture.componentInstance.occupe).toEqual([true, false]);
  });

  it("une note de moins d'une seconde compte pour une", async () => {
    await creer();
    await appuyer();
    await appuyer();
    expect(api.transcrire).toHaveBeenCalledWith(SON, 1);
  });

  it("Échap arrête l'enregistrement", async () => {
    await creer();
    await appuyer();
    await attendre(5);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await stable();
    expect(api.transcrire).toHaveBeenCalledWith(SON, 5);
  });

  it('arrêt seul à deux minutes', async () => {
    await creer();
    await appuyer();
    await attendre(119);
    expect(api.transcrire).not.toHaveBeenCalled();
    await attendre(1);
    expect(api.transcrire).toHaveBeenCalledWith(SON, 120);
  });

  it('les annonces du compteur', async () => {
    const reponse = new Subject<string>();
    api.transcrire.mockReturnValue(reponse);
    await creer();
    await appuyer();
    expect(annonce()).toBe('Enregistrement en cours. Appuyez de nouveau pour arrêter.');
    await attendre(89);
    expect(annonce()).toBe('Enregistrement en cours. Appuyez de nouveau pour arrêter.');
    await attendre(1);
    expect(annonce()).toBe('Plus que 30 secondes.');
    await appuyer();
    expect(annonce()).toBe('On écrit ce que vous avez dit…');
    reponse.next('Studio');
    reponse.complete();
    await stable();
    expect(annonce()).toBe('');
  });

  it('micro refusé', async () => {
    micro.ouvrir.mockRejectedValue(new DOMException('Refusé', 'NotAllowedError'));
    await creer();
    await appuyer();
    expect(alerte()).toBe("Le micro n'est pas autorisé. Autorisez-le dans votre navigateur, ou écrivez votre description.");
    expect(propre(bouton()?.textContent)).toBe('Décrire à voix haute');
    expect(bouton()?.hasAttribute('aria-disabled')).toBe(false);
  });

  it('micro en panne', async () => {
    micro.ouvrir.mockRejectedValue(new DOMException('Aucun micro', 'NotFoundError'));
    await creer();
    await appuyer();
    expect(alerte()).toBe("Le micro n'a pas pu démarrer. Écrivez votre description.");
  });

  it('voix indisponible', async () => {
    api.transcrire.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503, error: { code: 'voix_indisponible', message: 'Indisponible' } })),
    );
    await creer();
    await appuyer();
    await appuyer();
    expect(alerte()).toBe("La note vocale n'est pas disponible pour le moment. Écrivez votre description.");
    expect(bouton()).toBeNull();
    expect(fixture.componentInstance.perdue).toBe(1);
  });

  it('note vide', async () => {
    api.transcrire.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 422, error: { code: 'note_vide', message: 'Vide' } })));
    await creer();
    await appuyer();
    await appuyer();
    expect(alerte()).toBe("Nous n'avons rien entendu. Réessayez plus près du micro.");
    expect(bouton()).not.toBeNull();
  });

  it("un format refusé : réessayer n'y changerait rien, le bouton part", async () => {
    api.transcrire.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { code: 'format_note', message: 'Format', errors: { note: ["Ce format d'enregistrement n'est pas pris en charge."] } },
          }),
      ),
    );
    await creer();
    await appuyer();
    await appuyer();
    expect(alerte()).toBe('Ce navigateur enregistre dans un format que nous ne lisons pas. Écrivez votre description.');
    expect(bouton()).toBeNull();
    expect(fixture.componentInstance.perdue).toBe(1);
  });

  it('un autre refus de la note : réessayer reste possible', async () => {
    api.transcrire.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { message: 'Envoi', errors: { note: ["La note n'a pas pu être envoyée."] } } })),
    );
    await creer();
    await appuyer();
    await appuyer();
    expect(alerte()).toBe("La note n'a pas pu être transcrite. Réessayez ou écrivez votre description.");
    expect(bouton()).not.toBeNull();
    expect(fixture.componentInstance.perdue).toBe(0);
  });

  it("pendant l'envoi, le bouton garde le focus et ne fait rien", async () => {
    api.transcrire.mockReturnValue(new Subject<string>());
    await creer();
    await appuyer();
    bouton()!.focus();
    await appuyer();
    expect(bouton()?.disabled).toBe(false);
    expect(bouton()?.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(bouton());
    await appuyer();
    expect(prise.arreter).toHaveBeenCalledTimes(1);
    expect(micro.ouvrir).toHaveBeenCalledTimes(1);
  });

  it("sans réponse du serveur en 60 secondes, l'enregistreur se libère", async () => {
    api.transcrire.mockReturnValue(new Subject<string>());
    await creer();
    await appuyer();
    await appuyer();
    await attendre(59);
    expect(alerte()).toBe('');
    await attendre(1);
    expect(alerte()).toBe("La note n'a pas pu être transcrite. Réessayez ou écrivez votre description.");
    expect(fixture.componentInstance.occupe).toEqual([true, false]);
  });

  it("quitter la page pendant l'enregistrement coupe le micro", async () => {
    await creer();
    await appuyer();
    fixture.componentInstance.affiche.set(false);
    await stable();
    expect(prise.annuler).toHaveBeenCalledTimes(1);
    await attendre(130);
    expect(api.transcrire).not.toHaveBeenCalled();
  });
});
