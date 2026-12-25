import { DOCUMENT } from '@angular/common';
import { Injectable, LOCALE_ID, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE_URL } from '../config';
import { estAnglais } from '../regles/langue';

export interface PageSeo {
  titre: string;
  description?: string;
  /** L'adresse de la page sans /en, commençant par « / ». */
  chemin: string;
  image?: string | null;
  /** false : « noindex,follow ». */
  indexer?: boolean;
  type?: 'website' | 'article';
}

/**
 * Les balises d'une page pour Google et les aperçus de partage. Rendues par le serveur, puis mises à jour
 * (jamais doublées) quand on passe d'une page à l'autre dans le navigateur.
 */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly site = inject(SITE_URL).replace(/\/+$/, '');
  private readonly anglais = estAnglais(inject(LOCALE_ID));

  definir(p: PageSeo): void {
    const fr = this.site + p.chemin;
    const en = `${this.site}/en${p.chemin}`;
    const canonical = this.anglais ? en : fr;

    this.title.setTitle(`${p.titre} | BailleurNet`);
    this.balise('name', 'description', p.description);
    this.balise('name', 'robots', p.indexer === false ? 'noindex,follow' : undefined);

    this.lien('canonical', canonical);
    this.lien('alternate', fr, 'fr');
    this.lien('alternate', en, 'en');
    this.lien('alternate', fr, 'x-default');

    this.balise('property', 'og:title', p.titre);
    this.balise('property', 'og:description', p.description);
    this.balise('property', 'og:url', canonical);
    this.balise('property', 'og:type', p.type ?? 'website');
    this.balise('property', 'og:site_name', 'BailleurNet');
    this.balise('property', 'og:locale', this.anglais ? 'en_GB' : 'fr_FR');
    this.balise('property', 'og:image', p.image ?? undefined);
    this.balise('name', 'twitter:card', p.image ? 'summary_large_image' : 'summary');
  }

  /** Pose ou remplace une balise meta ; sans contenu, la retire. */
  private balise(attribut: 'name' | 'property', nom: string, contenu: string | undefined): void {
    if (contenu) {
      this.meta.updateTag({ [attribut]: nom, content: contenu });
    } else {
      this.meta.removeTag(`${attribut}="${nom}"`);
    }
  }

  private lien(rel: 'canonical' | 'alternate', href: string, hreflang?: string): void {
    const tete = this.document.head;
    const selecteur = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
    let lien = tete.querySelector<HTMLLinkElement>(selecteur);
    if (!lien) {
      lien = this.document.createElement('link');
      lien.setAttribute('rel', rel);
      if (hreflang) {
        lien.setAttribute('hreflang', hreflang);
      }
      tete.appendChild(lien);
    }
    lien.setAttribute('href', href);
  }
}
