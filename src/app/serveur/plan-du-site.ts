import { PlanDuSite } from '../api/modeles';

const XML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

function echapper(texte: string): string {
  return texte.replace(/[&<>"']/g, (c) => XML[c]);
}

/** La date du jour à Yaoundé (AAAA-MM-JJ), ou null si la date ne se lit pas. */
function jourAYaounde(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Douala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/**
 * Le plan du site pour Google : l'accueil, la page d'aide, les quartiers et les annonces en ligne,
 * chaque page en français et en anglais, chacune avec les deux versions en alternates.
 */
export function planDuSiteXml(donnees: PlanDuSite, siteUrl: string): string {
  const site = siteUrl.replace(/\/+$/, '');
  const pages: { chemin: string; jour: string | null }[] = [
    { chemin: '/', jour: null },
    { chemin: '/comment-ca-marche', jour: null },
    ...donnees.quartiers.map((q) => ({ chemin: `/${q.ville}/${q.slug}`, jour: null })),
    ...donnees.annonces.map((a) => ({
      chemin: `/annonce/${a.reference}/${a.slug}`,
      jour: a.updated_at ? jourAYaounde(a.updated_at) : null,
    })),
  ];

  const urls = pages.flatMap(({ chemin, jour }) => {
    const fr = echapper(site + chemin);
    const en = echapper(`${site}/en${chemin}`);
    const alternates =
      `    <xhtml:link rel="alternate" hreflang="fr" href="${fr}"/>\n` +
      `    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>\n`;
    const date = jour ? `    <lastmod>${jour}</lastmod>\n` : '';
    return [fr, en].map((loc) => `  <url>\n    <loc>${loc}</loc>\n${date}${alternates}  </url>\n`);
  });

  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('') +
    '</urlset>\n'
  );
}

/** Les pages privées ne sont pas explorées, dans les deux langues. */
export function robotsTxt(siteUrl: string): string {
  const prives = ['/publier', '/compte', '/connexion', '/equipe', '/c/'];
  const lignes = [...prives, ...prives.map((chemin) => `/en${chemin}`)].map((chemin) => `Disallow: ${chemin}`);
  return ['User-agent: *', ...lignes, '', `Sitemap: ${siteUrl.replace(/\/+$/, '')}/sitemap.xml`, ''].join('\n');
}

/** Ce que le serveur attend de fetch : de quoi tester sans réseau. */
export type Recuperer = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Au-delà, le plan du site répond 503 plutôt que de faire attendre le robot. */
const DELAI_API_MS = 4000;

/**
 * Le plan du site, lu à l'API (`api` : « …/api/v1 »). Null si l'API ne répond pas à temps, répond une erreur
 * ou autre chose qu'un plan du site : le serveur répond alors 503.
 */
export async function planDuSiteDepuisApi(api: string, siteUrl: string, recuperer: Recuperer = fetch): Promise<string | null> {
  try {
    const reponse = await recuperer(`${api}/plan-du-site`, { signal: AbortSignal.timeout(DELAI_API_MS) });
    if (!reponse.ok) {
      return null;
    }
    const donnees = (await reponse.json()) as Partial<PlanDuSite> | null;
    if (!Array.isArray(donnees?.quartiers) || !Array.isArray(donnees?.annonces)) {
      return null;
    }
    return planDuSiteXml(donnees as PlanDuSite, siteUrl);
  } catch {
    return null;
  }
}
