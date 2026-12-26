import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { brice } from '../../../testing/code-sms';
import { FormulaireConnexionFactice } from '../../../testing/connexion';
import { FeuilleConnexion, identifiantDe } from './feuille-connexion';
import { FormulaireConnexion } from './formulaire-connexion';

const tic = () => new Promise((r) => setTimeout(r));

describe('FeuilleConnexion', () => {
  let fixture: ComponentFixture<FeuilleConnexion>;

  beforeEach(async () => {
    TestBed.overrideComponent(FeuilleConnexion, { remove: { imports: [FormulaireConnexion] }, add: { imports: [FormulaireConnexionFactice] } });
    fixture = TestBed.createComponent(FeuilleConnexion);
    await stable();
  });

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const dialogue = () => fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
  const titre = () => propre(fixture.nativeElement.querySelector('h2')?.textContent);
  const formulaire = () => fixture.debugElement.query(By.directive(FormulaireConnexionFactice))?.componentInstance as FormulaireConnexionFactice | undefined;
  async function connecter(): Promise<void> {
    (fixture.nativeElement.querySelector('bn-formulaire-connexion button') as HTMLButtonElement).click();
    await stable();
  }

  it('répond le compte une fois connecté, et se ferme', async () => {
    expect(dialogue().open).toBe(false);
    const reponse = fixture.componentInstance.demander({ identifiant: '6 77 00 11 22' });
    await stable();
    expect(dialogue().open).toBe(true);
    expect(titre()).toBe('Connectez-vous');
    expect(formulaire()?.mode()).toBe('connexion');
    expect(formulaire()?.identifiant()).toBe('6 77 00 11 22');
    await connecter();
    expect(await reponse).toEqual(brice);
    expect(dialogue().open).toBe(false);
  });

  it('fermée avant la connexion : null', async () => {
    const reponse = fixture.componentInstance.demander();
    await stable();
    expect(formulaire()?.identifiant()).toBe('');
    dialogue().close();
    expect(await reponse).toBeNull();
    await stable();
    expect(fixture.nativeElement.querySelector('bn-formulaire-connexion')).toBeNull();
  });

  it('une deuxième demande fait répondre null à la première', async () => {
    const premiere = fixture.componentInstance.demander();
    await stable();
    const seconde = fixture.componentInstance.demander({ mode: 'inscription', identifiant: 'awa@exemple.cm' });
    await stable();
    expect(await premiere).toBeNull();
    expect(dialogue().open).toBe(true);
    expect(formulaire()?.mode()).toBe('inscription');
    expect(formulaire()?.identifiant()).toBe('awa@exemple.cm');
    await connecter();
    expect(await seconde).toEqual(brice);
  });

  it('le titre suit le mode, même changé dans la feuille', async () => {
    void fixture.componentInstance.demander({ mode: 'inscription' });
    await stable();
    expect(titre()).toBe('Créez votre compte');
    formulaire()!.mode.set('oubli');
    await stable();
    expect(titre()).toBe('Mot de passe oublié');
    formulaire()!.mode.set('connexion');
    await stable();
    expect(titre()).toBe('Connectez-vous');
  });

  it('identifiantDe : le numéro du compte, sinon son email', () => {
    expect(identifiantDe(brice)).toBe('6 77 00 11 22');
    expect(identifiantDe({ ...brice, phone: null, email: 'awa@exemple.cm' })).toBe('awa@exemple.cm');
    expect(identifiantDe({ ...brice, phone: null, email: null })).toBe('');
    expect(identifiantDe(null)).toBe('');
  });
});
