import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../../commun/seo.service';

/** Les conditions d'utilisation, en attendant le texte définitif de l'équipe. */
@Component({
  selector: 'bn-conditions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './simples.css',
  template: `
    <article class="simple">
      <h1 i18n="@@conditions.titre">Conditions d'utilisation</h1>
      <p class="provisoire" i18n="@@simples.provisoire">Texte provisoire&nbsp;: la version définitive sera fournie par l'équipe.</p>
      <p i18n="@@conditions.intro">BailleurNet aide à trouver un logement à louer au Cameroun, au mois ou à la nuit, et vous met en relation avec les propriétaires et les agents. En utilisant le site, vous acceptez les règles ci-dessous.</p>
      <section>
        <h2 i18n="@@conditions.annonces">Les annonces</h2>
        <p i18n="@@conditions.annonces.texte">Chaque annonce est relue par notre équipe avant sa mise en ligne. Celui qui la publie s'engage à décrire le logement tel qu'il est, avec son vrai prix et ses vraies photos.</p>
      </section>
      <section>
        <h2 i18n="@@comment.visite">La visite est toujours gratuite</h2>
        <p i18n="@@conditions.visite.texte">Il est interdit de demander de l'argent pour une visite. Si cela vous arrive, signalez l'annonce&nbsp;: notre équipe traite ces signalements en premier.</p>
      </section>
      <section>
        <h2 i18n="@@conditions.comptes">Les comptes</h2>
        <p i18n="@@conditions.comptes.texte">Un seul compte par numéro de téléphone, vérifié par SMS. Vous répondez de ce qui est publié depuis votre compte.</p>
      </section>
      <section>
        <h2 i18n="@@conditions.equipe">Ce que notre équipe peut faire</h2>
        <p i18n="@@conditions.equipe.texte">Notre équipe peut masquer ou retirer une annonce, et bloquer un compte, quand une règle n'est pas respectée ou qu'un signalement est confirmé.</p>
      </section>
    </article>
  `,
})
export class Conditions {
  constructor() {
    inject(Seo).definir({ titre: $localize`:@@conditions.titre:Conditions d'utilisation`, chemin: '/conditions' });
  }
}
