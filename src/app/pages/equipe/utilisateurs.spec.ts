import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { bouton, champ, dialogue, propre, refusApi, taper, tic, unePage, utilisateur } from '../../../testing/equipe';
import { EquipeApi } from '../../api/equipe.api';
import { Page, User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { Utilisateurs } from './utilisateurs';

describe('Utilisateurs', () => {
  let harness: RouterTestingHarness;
  let utilisateurs: Mock<(telephone: string | null, page: number) => Observable<Page<User>>>;
  let bloquer: Mock<(id: number) => Observable<User>>;
  let debloquer: Mock<(id: number) => Observable<User>>;

  beforeEach(() => {
    utilisateurs = vi.fn(() =>
      of(unePage([utilisateur(), utilisateur({ id: 3, first_name: 'Awa', last_name: 'Ndiaye', phone: '+237677009988', role: 'admin', listings_count: 1 })])),
    );
    bloquer = vi.fn(() => of(utilisateur({ status: 'bloque' })));
    debloquer = vi.fn(() => of(utilisateur()));
  });

  async function ouvrir(): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'equipe/utilisateurs', component: Utilisateurs }], withComponentInputBinding()),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { utilisateurs, bloquer, debloquer } },
        { provide: SessionService, useValue: { expiree: vi.fn() } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/equipe/utilisateurs');
    await stable();
    return harness.routeNativeElement!;
  }

  async function stable(): Promise<void> {
    await tic();
    await harness.fixture.whenStable();
    await tic();
  }

  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));
  const ligne = (el: HTMLElement, nom: string) => [...el.querySelectorAll<HTMLElement>('.utilisateur')].find((l) => l.textContent?.includes(nom))!;

  it('cherche avec les chiffres tapés', async () => {
    const el = await ouvrir();
    expect(utilisateurs).toHaveBeenLastCalledWith(null, 1);
    taper(champ(el, 'Numéro ou email'), '6 99 12');
    bouton(el, 'Chercher').click();
    await stable();
    expect(utilisateurs).toHaveBeenLastCalledWith('69912', 1);
    // Un seul chiffre : la liste complète.
    taper(champ(harness.routeNativeElement!, 'Numéro ou email'), '6');
    bouton(harness.routeNativeElement!, 'Chercher').click();
    await stable();
    expect(utilisateurs).toHaveBeenLastCalledWith(null, 1);
  });

  it('cherche un email tel quel, sans les espaces autour', async () => {
    const el = await ouvrir();
    taper(champ(el, 'Numéro ou email'), ' Awa@Exemple ');
    bouton(el, 'Chercher').click();
    await stable();
    expect(utilisateurs).toHaveBeenLastCalledWith('Awa@Exemple', 1);
    expect(harness.routeNativeElement!.querySelector('input[type="search"]')?.getAttribute('inputmode')).toBeNull();
    // Des lettres seules cherchent aussi dans les emails.
    taper(champ(harness.routeNativeElement!, 'Numéro ou email'), 'ngono');
    bouton(harness.routeNativeElement!, 'Chercher').click();
    await stable();
    expect(utilisateurs).toHaveBeenLastCalledWith('ngono', 1);
  });

  it("affiche l'email d'un bailleur sans numéro", async () => {
    utilisateurs = vi.fn(() => of(unePage([utilisateur({ phone: null, email: 'awa@exemple.cm' })])));
    const el = await ouvrir();
    expect(propre(ligne(el, 'Nadine').textContent)).toContain('Nadine Mbarga awa@exemple.cm Annonceur');
  });

  it('chaque compte : nom, numéro, rôle, état, annonces, inscription', async () => {
    const el = await ouvrir();
    expect(propre(ligne(el, 'Nadine').textContent)).toBe('Nadine Mbarga +237 6 99 12 34 56 Annonceur Actif 2 annonces Inscrit le 2 mai 2026 Bloquer');
    // Un membre de l'équipe ne se bloque pas : pas de bouton.
    expect(propre(ligne(el, 'Awa').textContent)).toBe('Awa Ndiaye +237 6 77 00 99 88 Admin Actif 1 annonce Inscrit le 2 mai 2026');
  });

  it('bloquer, débloquer', async () => {
    const el = await ouvrir();
    bouton(ligne(el, 'Nadine'), 'Bloquer').click();
    await stable();
    const d = dialogue(el);
    expect(propre(d.textContent)).toContain('Bloquer Nadine Mbarga ? Il ne pourra plus se connecter, et ses annonces en ligne seront masquées.');
    bouton(d, 'Bloquer').click();
    await stable();
    expect(bloquer).toHaveBeenCalledWith(9);
    expect(propre(ligne(el, 'Nadine').textContent)).toContain('Bloqué');
    expect(messages()).toContain('Compte bloqué.');

    bouton(ligne(el, 'Nadine'), 'Débloquer').click();
    await stable();
    expect(debloquer).toHaveBeenCalledWith(9);
    expect(propre(ligne(el, 'Nadine').textContent)).toContain('Actif');
    expect(messages()).toContain('Compte débloqué.');
  });

  it("membre de l'équipe", async () => {
    bloquer = vi.fn(refusApi(403, 'action_interdite'));
    const el = await ouvrir();
    bouton(ligne(el, 'Nadine'), 'Bloquer').click();
    await stable();
    bouton(dialogue(el), 'Bloquer').click();
    await stable();
    expect(messages()).toContain("Impossible : c'est un membre de l'équipe.");
    expect(propre(ligne(el, 'Nadine').textContent)).toContain('Actif');
  });
});
