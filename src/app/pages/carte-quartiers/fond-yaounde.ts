import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Le fond de la carte de Yaoundé, repris des maquettes : collines, lac municipal et grands axes, sans les noms des
 * quartiers (la carte les écrit aux positions que donne l'API). À poser dans un <svg> : <g bnFondYaounde></g>.
 */
@Component({
  selector: 'g[bnFondYaounde]',
  host: { class: 'fond', 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:rect x="-300" y="-300" width="1200" height="1120" fill="#EAF1EA"/>
    <svg:g fill="#E1ECE3">
      <svg:path d="M40 30c60-26 150-14 170 34s-26 96-86 102-128-22-130-70 14-50 46-66z"/>
      <svg:path d="M-10 190c50-16 110 2 118 44s-30 82-80 84-86-28-86-64 18-52 48-64z"/>
      <svg:path d="M30 400c56-20 130-4 140 40s-30 86-90 88-104-24-104-64 22-48 54-64z"/>
      <svg:path d="M500 270c50-18 110-2 116 40s-28 80-76 82-90-24-90-60 20-46 50-62z"/>
    </svg:g>
    <svg:g fill="none" stroke="#CDDFD1" stroke-width="1.2">
      <svg:path d="M70 52c44-18 108-10 122 24s-18 68-62 72-92-16-94-50 10-34 34-46z"/>
      <svg:path d="M98 72c26-10 64-6 72 14s-11 40-37 42-54-9-55-29 6-20 20-27z"/>
      <svg:path d="M14 214c34-11 76 2 82 30s-21 56-55 57-60-19-60-43 13-36 33-44z"/>
      <svg:path d="M60 424c38-14 90-3 97 27s-21 59-62 60-72-16-72-44 15-33 37-43z"/>
      <svg:path d="M526 292c34-12 76-1 80 27s-19 55-52 56-62-16-62-41 14-32 34-42z"/>
      <svg:path d="M548 312c18-6 40-1 42 14s-10 29-27 30-33-9-33-22 7-17 18-22z"/>
    </svg:g>
    <svg:path d="M226 240c15-11 42-9 50 6s-4 31-25 33-40-6-40-19 5-13 15-20z" fill="#CFE2EC"/>
    <svg:text x="242" y="297" font-family="Figtree,sans-serif" font-size="9.5" fill="#7C9AA8" text-anchor="middle" i18n="@@carte.lac">Lac municipal</svg:text>
    <svg:g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round">
      <svg:path d="M-300 318L-20 305C120 292 210 272 305 270S480 252 620 214L900 140"/>
      <svg:path d="M290 -300L296 -20C310 100 300 182 305 270S330 420 342 540L352 820"/>
      <svg:path d="M-40 820L110 540C168 440 222 362 305 270"/>
      <svg:path d="M900 640L620 480C524 424 420 330 305 270"/>
      <svg:path d="M40 -300L120 -20C170 60 220 120 305 160S470 170 560 60L700 -300"/>
    </svg:g>
  `,
})
export class FondYaounde {}
