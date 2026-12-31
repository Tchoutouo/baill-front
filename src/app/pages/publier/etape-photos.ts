import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MotifAlerte } from '../../api/modeles';
import { Icone } from '../../ui/icone/icone';
import { AVerifier } from './a-verifier';
import { ElementPhoto, FilePhotos, MAX_PHOTOS } from './file-photos';
import { SuiviLecture } from './suivi-lecture';

/**
 * Étape 2 : les photos, réduites sur le téléphone puis envoyées en arrière-plan ; on peut passer à l'étape suivante
 * pendant les envois. La première sert de couverture.
 */
@Component({
  selector: 'bn-etape-photos',
  imports: [Icone, AVerifier],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = photos();
    @if (titre()) {
      <h2 class="ph2" tabindex="-1" i18n="@@publier.etape2">Les photos</h2>
      <p class="plead" i18n="@@publier.photosConseil">Montrez la pièce, la douche, la cuisine et l'entrée.</p>
    }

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
          @if (signalee(e)) {
            <span class="signal" aria-hidden="true"><bn-icone nom="i-eye" /></span>
          }
          @if (i === 0) {
            @if (e.photo && suivi?.couvertureMarquee(e.photo.token)) {
              <bn-a-verifier class="av-cov" source="propose" />
            }
            <span class="cov" i18n="@@photos.couverture">Couverture</span>
          } @else {
            <button type="button" class="premier" (click)="mettreEnPremier(e)" i18n="@@photos.mettreEnPremier">Mettre en premier</button>
          }
          <button type="button" class="retirer" [attr.aria-label]="libelleRetirer(i)" (click)="retirer(e)">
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

    @if (signalees().length > 0) {
      <ul class="signalees">
        @for (x of signalees(); track x.e.id) {
          <li>
            @for (motif of x.motifs; track motif) {
              <p i18n="@@photos.signalee">Photo {{ x.numero }}&nbsp;: {{ messageMotif(motif) }}</p>
            }
            <div class="actions">
              <button type="button" (click)="retirer(x.e)" i18n="@@photos.retirer">Retirer</button>
              <button type="button" (click)="garder(x.e)" i18n="@@photos.garder">Garder</button>
            </div>
          </li>
        }
      </ul>
    }

    @if (echecs().length > 0) {
      <ul class="echecs">
        @for (x of echecs(); track x.e.id) {
          <li>
            <p class="erreur" i18n="@@photos.echecPhoto">Photo {{ x.numero }}&nbsp;: {{ x.e.erreur }}</p>
            <div class="actions">
              @if (x.e.reessayable) {
                <button type="button" (click)="p.reessayer(x.e.id)" i18n="@@photos.reessayer">Réessayer</button>
              }
              <button type="button" (click)="retirer(x.e)" i18n="@@photos.retirer">Retirer</button>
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
    .signal {
      position: absolute;
      top: 4px;
      left: 4px;
      z-index: 2;
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #fdf3cf;
      box-shadow: inset 0 0 0 1px #e9c64a;
      color: var(--ink);
    }
    .signal bn-icone {
      width: 15px;
      height: 15px;
    }
    /* Au-dessus de « Couverture » : le haut de la vignette porte déjà l'œil d'une photo signalée et le ×. */
    bn-a-verifier.av-cov {
      position: absolute;
      bottom: 30px;
      left: 6px;
      z-index: 2;
      max-width: calc(100% - 12px);
      margin: 0;
      padding: 1px 6px;
      font-size: 10.5px;
    }
    .signalees {
      display: grid;
      gap: 10px;
      margin: 12px 0 0;
      padding: 0;
      list-style: none;
    }
    .signalees li {
      padding: 10px 12px;
      border-radius: 12px;
      background: #fdf3cf;
      box-shadow: inset 0 0 0 1px #e9c64a;
    }
    .signalees p {
      margin: 0 0 4px;
      color: var(--ink);
      font-size: 14px;
      font-weight: 600;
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
    .signalees .actions,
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
  /** Faux sur l'écran d'aide, qui a son propre titre. */
  readonly titre = input(true);
  /** Absent hors de la page Publier : ni alertes ni couverture proposée. */
  protected readonly suivi = inject(SuiviLecture, { optional: true });

  /** Les photos que l'aide signale (numéro de maison, plaque, personne…), avec leurs motifs, dans l'ordre de la file. */
  protected readonly signalees = computed(() => {
    const alertes = this.suivi?.alertes() ?? [];
    return this.photos()
      .elements()
      .flatMap((e, i) => {
        const motifs = e.photo ? alertes.filter((a) => a.photo === e.photo?.token).map((a) => a.motif) : [];
        return motifs.length > 0 ? [{ e, numero: i + 1, motifs: [...new Set(motifs)] }] : [];
      });
  });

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

  protected signalee(e: ElementPhoto): boolean {
    return this.signalees().some((x) => x.e.id === e.id);
  }

  /** Retire la photo de la file ; ses alertes et sa marque de couverture partent avec elle. */
  protected retirer(e: ElementPhoto): void {
    this.photos().retirer(e.id);
    if (e.photo) {
      this.suivi?.oublierPhoto(e.photo.token);
    }
  }

  protected garder(e: ElementPhoto): void {
    if (e.photo) {
      this.suivi?.garderPhoto(e.photo.token);
    }
  }

  /** Une autre couverture choisie à la main : la proposition de l'aide n'est plus à vérifier. */
  protected mettreEnPremier(e: ElementPhoto): void {
    this.photos().mettreEnPremier(e.id);
    this.suivi?.choisirCouverture();
  }

  protected messageMotif(motif: MotifAlerte): string {
    switch (motif) {
      case 'numero_maison':
        return $localize`:@@photos.motifNumero:On voit peut-être un numéro de maison. L'adresse exacte ne doit pas apparaître.`;
      case 'plaque':
        return $localize`:@@photos.motifPlaque:On voit peut-être une plaque d'immatriculation. Elle ne doit pas apparaître.`;
      case 'personne':
        return $localize`:@@photos.motifPersonne:On voit peut-être une personne. Retirez la photo si elle n'a pas donné son accord.`;
      case 'document':
        return $localize`:@@photos.motifDocument:On voit peut-être un papier ou un écran. Vérifiez qu'il ne montre rien de personnel.`;
      case 'floue':
        return $localize`:@@photos.motifFloue:Cette photo semble floue. Une photo nette attire plus de visites.`;
      default:
        return $localize`:@@photos.motifSombre:Cette photo semble sombre. Une photo prise de jour attire plus de visites.`;
    }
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
