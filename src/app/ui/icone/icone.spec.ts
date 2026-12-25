import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Icone } from './icone';
import { iconeEquipement } from './icones';

@Component({ imports: [Icone], template: '<bn-icone nom="i-heart" />' })
class Hote {}

describe('Icone', () => {
  it('pointe vers le symbole', async () => {
    const fixture = TestBed.createComponent(Hote);
    await fixture.whenStable();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
    expect(svg?.querySelector('use')?.getAttribute('href')).toBe('#i-heart');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
  });

  it("icône d'un équipement", () => {
    expect(iconeEquipement('forage')).toBe('i-drop');
    expect(iconeEquipement('cuisine_equipee')).toBe('i-pot');
    expect(iconeEquipement('inconnu')).toBe('i-check');
  });
});
