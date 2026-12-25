import { TestBed } from '@angular/core/testing';
import { MiniCarte } from './mini-carte';

describe('MiniCarte', () => {
  it('un cercle sur le quartier, son nom, le fond de la ville', async () => {
    const fixture = TestBed.createComponent(MiniCarte);
    fixture.componentRef.setInput('x', 180);
    fixture.componentRef.setInput('y', 304);
    fixture.componentRef.setInput('nom', 'Melen');
    await fixture.whenStable();

    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('60 247 300 92');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Melen sur la carte de Yaoundé');
    const cercle = svg.querySelector('circle')!;
    expect([cercle.getAttribute('cx'), cercle.getAttribute('cy'), cercle.getAttribute('r')]).toEqual(['180', '292', '30']);
    expect(cercle.namespaceURI).toBe('http://www.w3.org/2000/svg');
    const nom = svg.querySelector('text.nom')!;
    expect(nom.textContent!.trim()).toBe('Melen');
    expect([nom.getAttribute('x'), nom.getAttribute('y')]).toEqual(['180', '304']);
    expect(svg.querySelector('g.fond')).not.toBeNull();
  });
});
