import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../../commun/seo.service';

/** Chercher, le vrai prix, contacter, la visite gratuite, signaler (#signaler, lien du pied de page) et publier. */
@Component({
  selector: 'bn-comment-ca-marche',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './simples.css',
  template: `
    <article class="simple">
      <h1 i18n="@@comment.titre">Comment ça marche</h1>
      <section>
        <h2 i18n="@@comment.chercher">Chercher</h2>
        <p i18n="@@comment.chercher.texte">Décrivez ce que vous cherchez en une phrase, par exemple «&nbsp;chambre à Melen, moins de 40&#8239;000 par mois&nbsp;». BailleurNet comprend le type de logement, le quartier, le prix et les dates, et vous montre les annonces qui correspondent.</p>
      </section>
      <section>
        <h2 i18n="@@comment.prix">Le vrai prix</h2>
        <p i18n="@@comment.prix.texte">Chaque annonce montre ce que vous verserez vraiment&nbsp;: au mois, le loyer, l'avance, la caution et la commission de l'agent&nbsp;; à la nuit, le total du séjour.</p>
      </section>
      <section>
        <h2 i18n="@@comment.contacter">Contacter</h2>
        <p i18n="@@comment.contacter.texte">Le bouton «&nbsp;Contacter&nbsp;» ouvre WhatsApp avec un message déjà écrit, ou appelle le propriétaire ou l'agent. Aucun compte n'est demandé.</p>
      </section>
      <section>
        <h2 i18n="@@comment.visite">La visite est toujours gratuite</h2>
        <p i18n="@@comment.visite.texte">Personne n'a le droit de vous faire payer une visite. Ne versez rien avant d'avoir visité le logement.</p>
      </section>
      <section id="signaler">
        <h2 i18n="@@comment.signaler">Signaler une annonce</h2>
        <p i18n="@@comment.signaler.texte">Sur la fiche, touchez «&nbsp;Signaler l'annonce&nbsp;» et choisissez ce qui ne va pas&nbsp;: visite payante, logement déjà loué, prix faux, photos qui ne correspondent pas, arnaque. Notre équipe regarde chaque signalement, ceux pour une visite payante en premier, et masque ou retire l'annonce si besoin.</p>
      </section>
      <section>
        <h2 i18n="@@comment.publier">Publier une annonce</h2>
        <p i18n="@@comment.publier.texte">Propriétaire ou agent, publiez votre logement en cinq étapes depuis votre téléphone. Notre équipe relit chaque annonce avant sa mise en ligne. Tous les 14&nbsp;jours, un SMS vous demande si le logement est toujours libre.</p>
      </section>
    </article>
  `,
})
export class CommentCaMarche {
  constructor() {
    inject(Seo).definir({ titre: $localize`:@@comment.titre:Comment ça marche`, chemin: '/comment-ca-marche' });
  }
}
