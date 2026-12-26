import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { brice, CodeSmsFactice } from '../../../testing/code-sms';
import { ErreurApi } from '../../api/erreurs';
import { CodeSms } from './code-sms';
import { FeuilleNumero, numeroAConfirmer, numeroConfirme } from './feuille-numero';

const tic = () => new Promise((r) => setTimeout(r));

describe('FeuilleNumero', () => {
  let fixture: ComponentFixture<FeuilleNumero>;

  beforeEach(async () => {
    TestBed.overrideComponent(FeuilleNumero, { remove: { imports: [CodeSms] }, add: { imports: [CodeSmsFactice] } });
    fixture = TestBed.createComponent(FeuilleNumero);
    await stable();
  });

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const propre = (s: string | null | undefined) => s?.replace(/\s+/g, ' ').trim() ?? '';
  const dialogue = () => fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
  const code = () => fixture.debugElement.query(By.directive(CodeSmsFactice))?.componentInstance as CodeSmsFactice | undefined;
  async function codeBon(): Promise<void> {
    (fixture.nativeElement.querySelector('bn-code-sms button') as HTMLButtonElement).click();
    await stable();
  }

  it('vrai une fois le numéro confirmé, et la feuille se ferme', async () => {
    expect(dialogue().open).toBe(false);
    const reponse = fixture.componentInstance.confirmer('+237699123456');
    await stable();
    expect(dialogue().open).toBe(true);
    expect(propre(fixture.nativeElement.querySelector('h2')?.textContent)).toBe('Confirmez votre numéro WhatsApp');
    expect(code()?.telephone()).toBe('+237699123456');
    await codeBon();
    expect(await reponse).toBe(true);
    expect(dialogue().open).toBe(false);
  });

  it('fermée avant : faux, et le code SMS disparaît', async () => {
    const reponse = fixture.componentInstance.confirmer('+237699123456');
    await stable();
    dialogue().close();
    expect(await reponse).toBe(false);
    await stable();
    expect(fixture.nativeElement.querySelector('bn-code-sms')).toBeNull();
  });

  it('une deuxième demande fait répondre faux à la première, avec un code SMS neuf pour le nouveau numéro', async () => {
    const premiere = fixture.componentInstance.confirmer('+237699123456');
    await stable();
    const avant = code();
    const seconde = fixture.componentInstance.confirmer('+237655443322');
    await stable();
    expect(await premiere).toBe(false);
    expect(code()).not.toBe(avant);
    expect(code()?.telephone()).toBe('+237655443322');
    await codeBon();
    expect(await seconde).toBe(true);
  });

  it('numeroConfirme : seulement un numéro de la liste du compte', () => {
    expect(numeroConfirme(brice, '+237677001122')).toBe(true);
    expect(numeroConfirme(brice, '+237699123456')).toBe(false);
    expect(numeroConfirme(null, '+237677001122')).toBe(false);
    const { confirmed_phones: _, ...sansListe } = brice;
    expect(numeroConfirme(sansListe, '+237677001122')).toBe(false);
  });

  it("numeroAConfirmer : le numéro d'un refus « numero_non_confirme », sinon null", () => {
    const refus = (statut: number, code: string | null, donnees: Record<string, unknown>) => new ErreurApi(statut, code, 'Refusé.', {}, null, donnees);
    expect(numeroAConfirmer(refus(422, 'numero_non_confirme', { phone: '+237699123456' }))).toBe('+237699123456');
    expect(numeroAConfirmer(refus(422, 'numero_non_confirme', {}))).toBeNull();
    expect(numeroAConfirmer(refus(422, 'donnees_invalides', { phone: '+237699123456' }))).toBeNull();
    expect(numeroAConfirmer(refus(409, 'numero_non_confirme', { phone: '+237699123456' }))).toBeNull();
  });
});
