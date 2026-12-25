import { LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { brice } from '../../../testing/code-sms';
import { bouton, champ, dialogue, propre, refusApi, taper, tic, utilisateur } from '../../../testing/equipe';
import { EquipeApi } from '../../api/equipe.api';
import { User } from '../../api/modeles';
import { MessagesService } from '../../commun/messages.service';
import { SessionService } from '../../commun/session.service';
import { Membres } from './membres';

const paul = utilisateur({ id: 1, role: 'super_admin', first_name: 'Paul', last_name: 'Essomba', phone: '+237677000001' });
const awa = utilisateur({ id: 3, role: 'admin', first_name: 'Awa', last_name: 'Ndiaye', phone: '+237677001122' });
const moi = utilisateur({ id: 4, role: 'admin', first_name: 'Rose', last_name: 'Kamga', phone: '+237677004455' });

describe('Membres', () => {
  let fixture: ComponentFixture<Membres>;
  let el: HTMLElement;
  let membres: Mock<() => Observable<User[]>>;
  let ajouterMembre: Mock<(corps: { phone: string; first_name: string; last_name: string }) => Observable<User>>;
  let retirerMembre: Mock<(id: number) => Observable<void>>;

  beforeEach(() => {
    membres = vi.fn(() => of([paul, awa, moi]));
    ajouterMembre = vi.fn(() => of(awa));
    retirerMembre = vi.fn(() => of(undefined));
  });

  async function ouvrir(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: EquipeApi, useValue: { membres, ajouterMembre, retirerMembre } },
        { provide: SessionService, useValue: { utilisateur: signal({ ...brice, id: 4, role: 'super_admin' }), expiree: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(Membres);
    el = fixture.nativeElement;
    await stable();
  }

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  async function ajouter(numero: string, prenom: string, nom: string): Promise<void> {
    taper(champ(el, 'Numéro'), numero);
    taper(champ(el, 'Prénom'), prenom);
    taper(champ(el, 'Nom'), nom);
    await stable();
    bouton(el, "Ajouter à l'équipe").click();
    await stable();
  }

  const messages = () => TestBed.inject(MessagesService).messages().map((m) => propre(m.texte));
  const ligne = (nom: string) => [...el.querySelectorAll<HTMLElement>('.membre')].find((l) => l.textContent?.includes(nom))!;

  it('ajoute un membre', async () => {
    await ouvrir();
    await ajouter('6 77 00 11 22', 'Awa', 'Ndiaye');
    expect(ajouterMembre).toHaveBeenCalledWith({ phone: '+237677001122', first_name: 'Awa', last_name: 'Ndiaye' });
    expect(messages()).toContain("Awa fait partie de l'équipe.");
    expect(membres).toHaveBeenCalledTimes(2);
    // Le formulaire repart vide.
    expect(champ(el, 'Numéro').value).toBe('');
  });

  it('numéro refusé : aucun appel', async () => {
    await ouvrir();
    await ajouter('222 23 45 67', 'Awa', 'Ndiaye');
    expect(propre(el.textContent)).toContain('Il faut un numéro de mobile (il commence par 6).');
    expect(ajouterMembre).not.toHaveBeenCalled();
  });

  it('prénom et nom requis', async () => {
    await ouvrir();
    await ajouter('6 77 00 11 22', ' ', '');
    expect(propre(el.textContent)).toContain('Indiquez le prénom.');
    expect(propre(el.textContent)).toContain('Indiquez le nom.');
    expect(ajouterMembre).not.toHaveBeenCalled();
  });

  it('super admin : refus', async () => {
    ajouterMembre = vi.fn(refusApi(403, 'action_interdite'));
    await ouvrir();
    await ajouter('6 77 00 00 01', 'Paul', 'Essomba');
    expect(messages()).toContain('Impossible sur votre propre compte ou sur un super admin.');
  });

  it("la liste ; retirer de l'équipe demande d'abord, jamais un super admin ni soi-même", async () => {
    await ouvrir();
    expect(propre(ligne('Paul').textContent)).toBe('Paul Essomba +237 6 77 00 00 01 Super admin');
    expect(propre(ligne('Rose').textContent)).toBe('Rose Kamga +237 6 77 00 44 55 Admin');
    bouton(ligne('Awa'), "Retirer de l'équipe").click();
    await stable();
    const d = dialogue(el);
    expect(propre(d.textContent)).toContain("Retirer Awa Ndiaye de l'équipe ?");
    bouton(d, 'Retirer').click();
    await stable();
    expect(retirerMembre).toHaveBeenCalledWith(3);
    expect(messages()).toContain("Awa ne fait plus partie de l'équipe.");
    expect(membres).toHaveBeenCalledTimes(2);
  });
});
