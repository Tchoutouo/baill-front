import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Seo } from '../../commun/seo.service';

/** Ce que BailleurNet garde, ce qui reste sur le téléphone, et ce qu'il ne fait pas ; en attendant le texte définitif. */
@Component({
  selector: 'bn-confidentialite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './simples.css',
  template: `
    <article class="simple">
      <h1 i18n="@@confidentialite.titre">Confidentialité</h1>
      <p class="provisoire" i18n="@@simples.provisoire">Texte provisoire&nbsp;: la version définitive sera fournie par l'équipe.</p>
      <section>
        <h2 i18n="@@confidentialite.garde">Ce que nous gardons</h2>
        <ul>
          <li i18n="@@confidentialite.garde.compte">Pour un compte&nbsp;: votre numéro de téléphone, votre prénom et votre nom, et votre courriel si vous le donnez.</li>
          <li i18n="@@confidentialite.garde.annonces">Les annonces et leurs photos, sans leur position GPS.</li>
          <li i18n="@@confidentialite.garde.signalements">Les signalements envoyés.</li>
          <li i18n="@@confidentialite.garde.recherches">Les phrases de recherche, pendant 90&nbsp;jours, sans adresse IP.</li>
        </ul>
      </section>
      <section>
        <h2 i18n="@@confidentialite.telephone">Ce qui reste sur votre téléphone</h2>
        <p i18n="@@confidentialite.telephone.texte">Vos favoris, les dernières fiches consultées et le brouillon d'une annonce restent dans votre navigateur. Ils ne nous sont pas envoyés.</p>
      </section>
      <section>
        <h2 i18n="@@confidentialite.cookies">Cookies</h2>
        <p i18n="@@confidentialite.cookies.texte">Un seul cookie, celui de la session, quand vous êtes connecté. Pas de publicité, pas de mesure d'audience.</p>
      </section>
      <section>
        <h2 i18n="@@confidentialite.numeros">Les numéros des annonces</h2>
        <p i18n="@@confidentialite.numeros.texte">Le numéro d'un propriétaire ou d'un agent est donné au moment où vous le contactez. Il ne figure pas dans les pages du site.</p>
      </section>
      <section>
        <h2 i18n="@@confidentialite.dictee">La dictée</h2>
        <p i18n="@@confidentialite.dictee.texte">Sur Chrome, la dictée est traitée par un service de Google. Si vous préférez, tapez votre recherche.</p>
      </section>
      <section>
        <h2 i18n="@@confidentialite.aide">L'aide à la publication</h2>
        <p i18n="@@confidentialite.aide.texte">Si vous utilisez l'aide à la publication, vos photos et votre message sont envoyés à OpenAI, qui les lit pour proposer les champs de l'annonce. Votre note vocale lui est aussi envoyée pour être écrite en texte&nbsp;; nous effaçons l'enregistrement dès que le texte revient. OpenAI ne se sert pas de ces données pour entraîner ses modèles. Il les garde au plus 30&nbsp;jours pour détecter les abus, sauf si la loi l'oblige à les garder plus longtemps, puis les efface. Nos journaux ne gardent ni votre message, ni l'enregistrement, ni sa transcription.</p>
      </section>
    </article>
  `,
})
export class Confidentialite {
  constructor() {
    inject(Seo).definir({ titre: $localize`:@@confidentialite.titre:Confidentialité`, chemin: '/confidentialite' });
  }
}
