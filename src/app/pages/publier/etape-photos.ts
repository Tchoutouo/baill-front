import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icone } from '../../ui/icone/icone';
import { ElementPhoto, FilePhotos, MAX_PHOTOS } from './file-photos';

/**
 * Étape 2 : les photos, réduites sur le téléphone puis envoyées en arrière-plan ; on peut passer à l'étape suivante
 * pendant les envois. La première sert de couverture.
 */
@Component({
  selector: 'bn-etape-photos',
  imports: [Icone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = photos();
    <h2 class="ph2" tabindex="-1" i18n="@@publier.etape2">Les photos</h2>
    <p class="plead" i18n="@@publier.photosConseil">Montrez la pièce, la douche, la cuisine et l'entrée.</p>

    <ul class="pgrid">
      @for (e of p.elements(); track e.id; let i = $index) {
        <li class="tile" [class.up]="enCours(e)" [class.ko]="enEchec(e)">
          @if (e.apercu) {
            <img [src]="e.apercu" alt="" />
          }
          <span class="visuellement-cache">{{ etatLisible(e, i) }}</span>
          @if (enCours(e)) {
            <span class="pct" aria-hidden="true">
              <span class="ring" [style.--p]="e.pourcentage"><span>{{ e.pourcentage }}&nbsp;%</span></span>
            </span>
          } @else if (enEchec(e)) {
            <span class="echoue" aria-hidden="true"><bn-icone nom="i-close" /><ng-container i18n="@@photos.enEchec">En échec</ng-container></span>
          }
          @if (i === 0) {
            <span class="cov" i18n="@@photos.couverture">Couverture</span>
          } @else {
            <button type="button" class="premier" (click)="p.mettreEnPremier(e.id)" i18n="@@photos.mettreEnPremier">Mettre en premier</button>
          }
          <button type="button" class="retirer" [attr.aria-label]="libelleRetirer(i)" (click)="p.retirer(e.id)">
            <bn-icone nom="i-close" />
          </button>
        </li>
      }
      @if (p.elements().length < max) {
        <li>
          <button type="button" class="tile add" aria-describedby="pub-aide-photos" (click)="fichier.click()">
            <bn-icone nom="i-camera" />
            <span i18n="@@photos.ajouter">Ajouter des photos</span>
          </button>
        </li>
      }
    </ul>
    <input #fichier type="file" accept="image/*" multiple hidden (change)="ajouter($event)" />
    <p class="aide" id="pub-aide-photos" i18n="@@photos.aide">1 photo au minimum, 12 au maximum. La première sert de couverture.</p>

    @if (echecs().length > 0) {
      <ul class="echecs">
        @for (x of echecs(); track x.e.id) {
          <li>
            <p class="erreur" i18n="@@photos.echecPhoto">Photo {{ x.numero }}&nbsp;: {{ x.e.erreur }}</p>
            <div class="actions">
              @if (x.e.reessayable) {
                <button type="button" (click)="p.reessayer(x.e.id)" i18n="@@photos.reessayer">Réessayer</button>
              }
              <button type="button" (click)="p.retirer(x.e.id)" i18n="@@photos.retirer">Retirer</button>
            </div>
          </li>
        }
      </ul>
    }
    @if (p.erreurFile(); as m) {
      <p class="erreur" role="alert">{{ m }}</p>
    }
    @if (erreur(); as m) {
      <p class="erreur" role="alert">{{ m }}</p>
    }

    <p class="note" i18n="@@photos.note">{p.elements().length, plural, =0 {Aucune photo pour l'instant.} =1 {1 photo sur 12.} other {{{ p.elements().length }} photos sur 12.}} Elles sont réduites sur votre téléphone pour économiser vos données, et partent pendant que vous continuez.</p>
    <p class="tip" i18n="@@photos.astuce">Astuce&nbsp;: prenez les photos de jour, téléphone à l'horizontale.</p>
  `,
  styleUrls: ['./formulaire.css'],
  styles: `
    .pgrid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin: 14px 0 0;
      padding: 0;
      list-style: none;
    }
    .tile {
      position: relative;
      aspect-ratio: 1;
      overflow: hidden;
      border-radius: 12px;
      background: #cfd9d1;
    }
    .tile img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .tile.up::after,
    .tile.ko::after {
      content: '';
      position: absolute;
      inset: 0;
      background: rgba(20, 42, 30, 0.45);
    }
    .tile.ko::after {
      background: rgba(166, 61, 42, 0.55);
    }
    .pct,
    .echoue {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: grid;
      place-items: center;
    }
    .ring {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: conic-gradient(#fff 0 calc(var(--p, 0) * 1%), rgba(255, 255, 255, 0.3) 0 100%);
    }
    .ring span {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: rgba(20, 42, 30, 0.8);
      color: #fff;
      font-size: 10.5px;
      font-weight: 700;
    }
    .echoue {
      align-content: center;
      gap: 2px;
      color: #fff;
      font-size: 11.5px;
      font-weight: 700;
    }
    .echoue bn-icone {
      width: 20px;
      height: 20px;
    }
    .cov,
    .premier {
      position: absolute;
      bottom: 6px;
      left: 6px;
      z-index: 2;
      padding: 3px 8px;
      border: 0;
      border-radius: var(--r-pilule);
      background: #fff;
      color: var(--ink);
      font: inherit;
      font-size: 10.5px;
      font-weight: 700;
    }
    /* Sur deux lignes serrées s'il le faut, pour couvrir le moins de photo possible. */
    .premier {
      max-width: calc(100% - 12px);
      padding: 4px 8px;
      font-size: 10px;
      line-height: 1.2;
      text-align: left;
      cursor: pointer;
    }
    .retirer {
      position: absolute;
      top: 4px;
      right: 4px;
      z-index: 2;
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.92);
      color: var(--ink);
      cursor: pointer;
    }
    .retirer bn-icone {
      width: 16px;
      height: 16px;
    }
    .tile.add {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      padding: 6px;
      border: 1.5px dashed #afc2b4;
      background: #fff;
      color: var(--green);
      font: inherit;
      font-size: 12px;
      font-weight: 700;
      text-align: center;
      cursor: pointer;
    }
    .tile.add bn-icone {
      width: 24px;
      height: 24px;
    }
    .echecs {
      display: grid;
      gap: 10px;
      margin: 12px 0 0;
      padding: 0;
      list-style: none;
    }
    .echecs li {
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--red-soft);
    }
    .echecs .erreur {
      margin: 0;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
    .actions button {
      min-height: 40px;
      padding: 0 14px;
      border: 1.5px solid var(--ink);
      border-radius: 12px;
      background: #fff;
      color: var(--ink);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .tip {
      margin: 10px 0 0;
      color: var(--slate);
      font-size: 12.5px;
    }
  `,
})
export class EtapePhotos {
  readonly photos = input.required<FilePhotos>();
  /** « Ajoutez au moins une photo. » ou un refus du serveur sur les photos. */
  readonly erreur = input<string | null>(null);

  protected readonly max = MAX_PHOTOS;
  protected readonly echecs = computed(() =>
    this.photos()
      .elements()
      .flatMap((e, i) => (this.enEchec(e) && e.erreur ? [{ e, numero: i + 1 }] : [])),
  );

  protected enCours(e: ElementPhoto): boolean {
    return e.etat === 'reduction' || e.etat === 'envoi';
  }

  protected enEchec(e: ElementPhoto): boolean {
    return e.etat === 'echec' || e.etat === 'disparue';
  }

  protected libelleRetirer(i: number): string {
    return $localize`:@@photos.retirerNumero:Retirer la photo ${i + 1}:numero:`;
  }

  /** Ce que la vignette dit à un lecteur d'écran. */
  protected etatLisible(e: ElementPhoto, i: number): string {
    const n = i + 1;
    if (e.etat === 'reduction') {
      return $localize`:@@photos.etatReduction:Photo ${n}:numero:\u00a0: préparation`;
    }
    if (e.etat === 'envoi') {
      return $localize`:@@photos.etatEnvoi:Photo ${n}:numero:\u00a0: envoi, ${e.pourcentage}:pourcentage:\u00a0%`;
    }
    if (this.enEchec(e)) {
      return $localize`:@@photos.etatEchec:Photo ${n}:numero:\u00a0: en échec`;
    }
    return $localize`:@@photos.etatPrete:Photo ${n}:numero:`;
  }

  protected ajouter(e: Event): void {
    const champ = e.target as HTMLInputElement;
    const fichiers = [...(champ.files ?? [])];
    // Vidé pour qu'un même fichier, choisi de nouveau, déclenche encore « change ».
    champ.value = '';
    if (fichiers.length > 0) {
      this.photos().ajouter(fichiers);
    }
  }
}
