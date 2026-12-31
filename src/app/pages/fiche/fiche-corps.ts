import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, LOCALE_ID, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Equipement, Fiche, Periode, PhotoCarte } from '../../api/modeles';
import { ReferentielService } from '../../api/referentiel.service';
import { anciennete, ilYA } from '../../regles/dates';
import { nomTypeMeuble } from '../../regles/etiquettes';
import { estAnglais } from '../../regles/langue';
import { Icone } from '../../ui/icone/icone';
import { iconeEquipement } from '../../ui/icone/icones';
import { MiniCarte } from '../carte-quartiers/mini-carte';
import { Galerie } from './galerie';
import { DatesSejour, VraiPrix } from './vrai-prix';

/** Toutes les photos d'une fiche ; à défaut, la couverture. */
export function photosDeLaFiche(f: Fiche): PhotoCarte[] {
  return f.photos.length > 0 ? f.photos : f.photo ? [f.photo] : [];
}

/**
 * Le corps d'une fiche : les photos, le titre, le quartier et le repère, qui publie, le vrai prix, ce qu'il y a, la
 * description et le quartier sur la carte. Ses éléments prennent place dans la mise en page de la page qui l'accueille
 * (la grille de la fiche publique, l'aperçu de l'équipe). La fiche publique y projette ses actions (attribut `actions`),
 * « Contacter » sous le prix (`apres-prix`) et le rappel de la visite gratuite (`fin`).
 */
@Component({
  selector: 'bn-fiche-corps',
  imports: [RouterLink, Galerie, VraiPrix, MiniCarte, Icone],
  templateUrl: './fiche-corps.html',
  styleUrl: './fiche-corps.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FicheCorps {
  readonly fiche = input.required<Fiche>();
  readonly periode = input.required<Periode>();
  readonly dates = input<DatesSejour | null>(null);
  /** Dans une page qui a déjà son titre principal : le titre de l'annonce passe au niveau 2, ses parties au niveau 3. */
  readonly apercu = input(false);
  readonly periodeChoisie = output<Periode>();
  readonly datesChangees = output<DatesSejour | null>();

  private readonly locale = inject(LOCALE_ID);
  private readonly referentiel = inject(ReferentielService);

  protected readonly photos = computed(() => photosDeLaFiche(this.fiche()));
  protected readonly deuxPrix = computed(() => this.fiche().price_month !== null && this.fiche().price_night !== null);
  protected readonly typeLogement = computed(() => nomTypeMeuble(this.fiche().type, this.fiche().furnished));
  protected readonly publie = computed(() => {
    const quand = this.fiche().published_at;
    return quand ? $localize`:@@fiche.publie:Publié ${ilYA(quand, new Date(), this.locale)}:quand:` : null;
  });
  /** La page du quartier, pour un quartier de la liste et hors des aperçus (on n'y quitte pas la page). */
  protected readonly lienQuartier = computed(() => {
    const f = this.fiche();
    return f.quartier.status === 'valide' && !this.apercu() ? ['/', f.ville.slug, f.quartier.slug] : null;
  });
  /** Après le nom du quartier : « , Douala » et le repère. */
  protected readonly suiteLieu = computed(() => {
    const f = this.fiche();
    return f.landmark ? `, ${f.ville.name}, ${f.landmark}` : `, ${f.ville.name}`;
  });
  /** La mini-carte, pour une ville qui a sa carte. */
  protected readonly avecCarte = computed(() => this.referentiel.ville(this.fiche().ville.slug)?.has_map === true);
  protected readonly publieur = computed(() => {
    const p = this.fiche().publisher_info;
    return {
      nom: p.first_name ? (p.initial ? `${p.first_name} ${p.initial}.` : p.first_name) : null,
      initiales: p.first_name ? `${p.first_name.charAt(0)}${p.initial?.charAt(0) ?? ''}`.toLocaleUpperCase(this.locale) : null,
      depuis: p.member_since ? anciennete(p.member_since, new Date()) : null,
    };
  });

  /** Au-delà de 300 caractères, la description est repliée à 6 lignes ; dépliée, elle le reste jusqu'à l'annonce suivante. */
  protected readonly longue = computed(() => this.fiche().description.length > 300);
  protected readonly deplie = linkedSignal({ source: () => this.fiche().reference, computation: () => false });

  protected icone(code: string): string {
    return iconeEquipement(code);
  }

  protected libelle(e: Equipement): string {
    return estAnglais(this.locale) ? e.label_en : e.label_fr;
  }
}
