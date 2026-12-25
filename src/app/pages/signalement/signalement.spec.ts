import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AnnoncesApi } from '../../api/annonces.api';
import { ErreurApi } from '../../api/erreurs';
import { Motif } from '../../api/modeles';
import { Signalement } from './signalement';

/** Laisse Angular rafraîchir la vue après un clic ou un événement. */
const tic = () => new Promise((r) => setTimeout(r));

describe('Signalement', () => {
  let fixture: ComponentFixture<Signalement>;
  let el: HTMLElement;
  let signaler: ReturnType<typeof vi.fn<(ref: string, corps: { reason: Motif; comment?: string; phone?: string }) => Observable<void>>>;
  let fermetures: number;

  beforeEach(async () => {
    signaler = vi.fn((_ref: string, _corps: { reason: Motif; comment?: string; phone?: string }) => of(undefined));
    TestBed.configureTestingModule({ providers: [{ provide: AnnoncesApi, useValue: { signaler } }] });
    fixture = TestBed.createComponent(Signalement);
    fixture.componentRef.setInput('reference', 'BN-2317');
    fermetures = 0;
    fixture.componentInstance.fermer.subscribe(() => fermetures++);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  function champ(nom: string): HTMLInputElement | HTMLTextAreaElement {
    const label = [...el.querySelectorAll('label')].find((l) => l.textContent?.replace(/\s+/g, ' ').trim().startsWith(nom));
    const c = label?.control ?? label?.querySelector('input, textarea');
    if (!c) {
      throw new Error(`Pas de champ « ${nom} »`);
    }
    return c as HTMLInputElement | HTMLTextAreaElement;
  }
  function saisir(nom: string, valeur: string): void {
    const c = champ(nom);
    c.value = valeur;
    c.dispatchEvent(new Event('input'));
  }
  function choisir(nom: string): void {
    champ(nom).click();
  }
  async function envoyer(): Promise<void> {
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Envoyer le signalement')!.click();
    await tic();
    await fixture.whenStable();
  }
  const texte = (s: string) => el.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  it('six motifs, sous « Que se passe-t-il ? »', () => {
    expect(texte('fieldset legend')).toBe('Que se passe-t-il ?');
    expect([...el.querySelectorAll('fieldset label')].map((l) => l.textContent?.trim())).toEqual([
      "On m'a demandé de payer la visite",
      'Le logement est déjà loué',
      "Le prix n'est pas le bon",
      'Les photos ne correspondent pas',
      'Arnaque ou faux bailleur',
      'Autre',
    ]);
    expect([...el.querySelectorAll<HTMLInputElement>('fieldset input')].every((i) => i.type === 'radio')).toBe(true);
    expect(champ('Commentaire (facultatif)').maxLength).toBe(1000);
    expect(texte('.aide')).toBe('Pour que notre équipe puisse vous rappeler.');
  });

  it('envoie le motif, le commentaire et le numéro normalisé', async () => {
    choisir("On m'a demandé de payer la visite");
    saisir('Commentaire (facultatif)', 'Il voulait 5000');
    saisir('Votre numéro (facultatif)', '6 99 12 34 56');
    await envoyer();
    expect(signaler).toHaveBeenCalledWith('BN-2317', { reason: 'frais_de_visite', comment: 'Il voulait 5000', phone: '+237699123456' });
    expect(texte('.merci')).toBe('Merci. Notre équipe va regarder cette annonce.');
    expect(el.querySelector('form')).toBeNull();
    expect(document.activeElement?.textContent?.trim()).toBe('Fermer');

    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Fermer')!.click();
    expect(fermetures).toBe(1);
  });

  it('numéro refusé : message, aucun envoi', async () => {
    choisir('Autre');
    saisir('Votre numéro (facultatif)', '69912345');
    await envoyer();
    const numero = champ('Votre numéro (facultatif)');
    expect(texte('#' + numero.getAttribute('aria-describedby')!.split(' ').find((id) => id.includes('erreur')))).toBe(
      'Numéro camerounais à 9 chiffres, par exemple 6 99 12 34 56.',
    );
    expect(numero.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(numero);
    expect(signaler).not.toHaveBeenCalled();
  });

  it('motif obligatoire', async () => {
    saisir('Commentaire (facultatif)', 'Bizarre');
    await envoyer();
    expect(texte('fieldset .erreur')).toBe('Choisissez un motif.');
    expect(document.activeElement).toBe(el.querySelector('fieldset input'));
    expect(signaler).not.toHaveBeenCalled();
  });

  it('sans commentaire ni numéro', async () => {
    choisir('Le logement est déjà loué');
    saisir('Commentaire (facultatif)', '   ');
    await envoyer();
    expect(signaler).toHaveBeenCalledWith('BN-2317', { reason: 'deja_loue' });
  });

  it('trop de signalements, puis une autre erreur : le formulaire reste là', async () => {
    choisir('Arnaque ou faux bailleur');
    signaler.mockReturnValueOnce(throwError(() => new ErreurApi(429, 'trop_de_demandes', 'Trop de demandes.')));
    await envoyer();
    expect(texte('[role="alert"]')).toBe('Vous avez envoyé plusieurs signalements. Réessayez plus tard.');
    expect(el.querySelector('form')).not.toBeNull();

    signaler.mockReturnValueOnce(throwError(() => new ErreurApi(500, 'erreur', 'Erreur.')));
    await envoyer();
    expect(texte('[role="alert"]')).toBe("Le signalement n'a pas pu être envoyé. Vérifiez votre connexion, puis réessayez.");
  });

  it('un seul envoi à la fois', async () => {
    choisir('Autre');
    signaler.mockReturnValue(new Subject<void>());
    await envoyer();
    await envoyer();
    expect(signaler).toHaveBeenCalledTimes(1);
  });
});
