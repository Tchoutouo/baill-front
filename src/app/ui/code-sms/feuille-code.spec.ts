import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { brice, CodeSmsFactice } from '../../../testing/code-sms';
import { CodeSms } from './code-sms';
import { FeuilleCode } from './feuille-code';

const tic = () => new Promise((r) => setTimeout(r));

describe('FeuilleCode', () => {
  let fixture: ComponentFixture<FeuilleCode>;

  beforeEach(async () => {
    TestBed.overrideComponent(FeuilleCode, { remove: { imports: [CodeSms] }, add: { imports: [CodeSmsFactice] } });
    fixture = TestBed.createComponent(FeuilleCode);
    await stable();
  });

  async function stable(): Promise<void> {
    await tic();
    await fixture.whenStable();
    await tic();
  }

  const dialogue = () => fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;

  it('ouvre la feuille avec le numéro du compte, et répond oui une fois connecté', async () => {
    expect(dialogue().open).toBe(false);
    const reponse = fixture.componentInstance.demander('+237677001122');
    await stable();
    expect(dialogue().open).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Vérifiez votre numéro');
    expect(fixture.debugElement.query(By.directive(CodeSmsFactice)).componentInstance.telephone()).toBe('+237677001122');
    expect(fixture.debugElement.query(By.directive(CodeSmsFactice)).componentInstance.titreVerification()).toBe(false);
    (fixture.nativeElement.querySelector('bn-code-sms button') as HTMLButtonElement).click();
    expect(await reponse).toEqual(brice);
    await stable();
    expect(dialogue().open).toBe(false);
  });

  it('fermée avant la connexion : non', async () => {
    const reponse = fixture.componentInstance.demander(null);
    await stable();
    dialogue().close();
    expect(await reponse).toBeNull();
    await stable();
    expect(fixture.nativeElement.querySelector('bn-code-sms')).toBeNull();
  });
});
