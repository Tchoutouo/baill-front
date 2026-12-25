import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { EcranService } from '../../commun/ecran';
import { InstallationService } from '../../commun/installation.service';
import { Icone } from '../icone/icone';

/**
 * La carte « Installer BailleurNet », en bas de l'accueil, sur téléphone seulement : rien à partir de 900 px,
 * ni si l'app est déjà installée ou la carte masquée. Sur Android, elle ouvre l'invite de Chrome ; sur iPhone, elle explique le geste.
 */
@Component({
  selector: 'bn-carte-installer',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <section class="carte" aria-labelledby="installer-titre">
        <span class="brand-mark" aria-hidden="true"><bn-icone nom="i-key" /></span>
        <div class="corps">
          <h2 id="installer-titre" i18n="@@installer.titre">Installer BailleurNet</h2>
          @if (installation.invite()) {
            <p i18n="@@installer.android">Ajoutez BailleurNet à votre écran d'accueil&nbsp;: il s'ouvre comme une application, même avec une connexion faible.</p>
            <button type="button" class="installer" (click)="installation.installer()" i18n="@@installer.bouton">Installer</button>
          } @else {
            <p i18n="@@installer.ios">Touchez le bouton Partager <bn-icone class="partager" nom="i-share" />, puis «&nbsp;Sur l'écran d'accueil&nbsp;».</p>
          }
        </div>
        <button type="button" class="masquer" (click)="installation.masquer()"><bn-icone nom="i-close" /><span class="visuellement-cache" i18n="@@installer.masquer">Masquer</span></button>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .carte {
      position: relative;
      display: flex;
      gap: 12px;
      align-items: flex-start;
      margin: 0 14px 14px;
      padding: 14px;
      border-radius: 20px;
      background: var(--green-soft);
    }
    .brand-mark {
      flex: none;
      width: 40px;
      height: 40px;
      border-radius: 11px;
    }
    .brand-mark bn-icone {
      width: 24px;
      height: 24px;
    }
    .brand-mark::after {
      border-color: var(--green-soft);
    }
    .corps {
      padding-right: 30px;
    }
    h2 {
      margin: 0;
      font-size: 15px;
      line-height: 1.3;
    }
    p {
      margin: 3px 0 0;
      font-size: 13.5px;
      line-height: 1.4;
      color: var(--slate);
    }
    .partager {
      width: 1.15em;
      height: 1.15em;
      vertical-align: -0.2em;
      color: var(--ink);
    }
    .installer {
      margin-top: 10px;
      min-height: 40px;
      padding: 0 16px;
      border: 0;
      border-radius: 10px;
      background: var(--green);
      color: #fff;
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .masquer {
      position: absolute;
      top: 6px;
      right: 6px;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border: 0;
      border-radius: 12px;
      background: transparent;
      color: var(--slate);
      cursor: pointer;
    }
    .masquer bn-icone {
      width: 18px;
      height: 18px;
    }
    .installer:focus-visible,
    .masquer:focus-visible {
      outline: 3px solid var(--ink);
      outline-offset: 2px;
    }
  `,
})
export class CarteInstaller {
  protected readonly installation = inject(InstallationService);
  private readonly ecran = inject(EcranService);

  protected readonly visible = computed(
    () =>
      !this.ecran.large() &&
      !this.installation.estInstallee &&
      !this.installation.masquee() &&
      (this.installation.invite() || this.installation.estIos),
  );
}
