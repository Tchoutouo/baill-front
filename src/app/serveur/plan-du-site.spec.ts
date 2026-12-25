import { planDuSiteDepuisApi, planDuSiteXml, robotsTxt } from './plan-du-site';

const SITE = 'https://bailleurnet.com';

function annonce(slug: string, updated_at: string | null) {
  return { reference: 'BN-4821', slug, ville: 'yaounde', quartier: 'melen', updated_at };
}

describe('planDuSiteXml', () => {
  it('deux langues et leurs alternates', () => {
    const xml = planDuSiteXml(
      { quartiers: [{ ville: 'yaounde', slug: 'melen' }], annonces: [annonce('chambre-moderne', '2027-01-08T10:00:00+01:00')] },
      SITE,
    );
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">');
    expect(xml).toContain('<loc>https://bailleurnet.com/</loc>');
    expect(xml).toContain('<loc>https://bailleurnet.com/en/</loc>');
    expect(xml).toContain('<loc>https://bailleurnet.com/comment-ca-marche</loc>');
    expect(xml).toContain('<loc>https://bailleurnet.com/yaounde/melen</loc>');
    expect(xml).toContain('<loc>https://bailleurnet.com/en/yaounde/melen</loc>');
    expect(xml).toMatch(/<loc>https:\/\/bailleurnet\.com\/annonce\/BN-4821\/chambre-moderne<\/loc>\s*<lastmod>2027-01-08<\/lastmod>/);
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="en" href="https://bailleurnet.com/en/annonce/BN-4821/chambre-moderne"/>');
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="fr" href="https://bailleurnet.com/annonce/BN-4821/chambre-moderne"/>');
    // Quatre chemins, deux langues chacun, et chaque <url> porte les deux alternates.
    expect(xml.match(/<url>/g)?.length).toBe(8);
    expect(xml.match(/<xhtml:link /g)?.length).toBe(16);
  });

  it('date de Yaoundé', () => {
    const xml = planDuSiteXml({ quartiers: [], annonces: [annonce('chambre-moderne', '2027-01-07T23:30:00Z')] }, SITE);
    expect(xml).toContain('<lastmod>2027-01-08</lastmod>');
  });

  it('sans date, pas de lastmod', () => {
    const xml = planDuSiteXml({ quartiers: [], annonces: [annonce('chambre-moderne', null)] }, SITE);
    expect(xml).not.toContain('<lastmod>');
  });

  it('échappe le XML', () => {
    const xml = planDuSiteXml({ quartiers: [], annonces: [annonce('a&b<"\'>', null)] }, SITE);
    expect(xml).toContain('/annonce/BN-4821/a&amp;b&lt;&quot;&apos;&gt;</loc>');
    expect(xml).not.toContain('a&b');
  });
});

describe('planDuSiteDepuisApi', () => {
  const API = 'http://api.interne/api/v1';
  const reponse = (ok: boolean, corps: unknown) => Promise.resolve({ ok, json: () => Promise.resolve(corps) });

  it("demande /plan-du-site à l'API, avec un délai, et rend le XML", async () => {
    const demandes: { url: string; signal: AbortSignal }[] = [];
    const xml = await planDuSiteDepuisApi(API, SITE, (url, init) => {
      demandes.push({ url, signal: init.signal });
      return reponse(true, { quartiers: [{ ville: 'yaounde', slug: 'melen' }], annonces: [] });
    });
    expect(demandes.map((d) => d.url)).toEqual(['http://api.interne/api/v1/plan-du-site']);
    expect(demandes[0].signal.aborted).toBe(false);
    expect(xml).toContain('<loc>https://bailleurnet.com/yaounde/melen</loc>');
  });

  it("rien si l'API ne répond pas à temps", async () => {
    const xml = await planDuSiteDepuisApi(API, SITE, () => Promise.reject(new DOMException('délai dépassé', 'TimeoutError')));
    expect(xml).toBeNull();
  });

  it("rien si l'API répond par une erreur", async () => {
    expect(await planDuSiteDepuisApi(API, SITE, () => reponse(false, { message: 'Erreur' }))).toBeNull();
  });

  it('rien si la réponse n\'est pas un plan du site', async () => {
    expect(await planDuSiteDepuisApi(API, SITE, () => reponse(true, { message: 'Bonjour' }))).toBeNull();
    expect(await planDuSiteDepuisApi(API, SITE, () => Promise.resolve({ ok: true, json: () => Promise.reject(new SyntaxError('JSON')) }))).toBeNull();
  });
});

describe('robotsTxt', () => {
  it('les pages privées et le plan du site', () => {
    const texte = robotsTxt(SITE);
    expect(texte.startsWith('User-agent: *\n')).toBe(true);
    for (const chemin of ['/publier', '/compte', '/connexion', '/equipe', '/c/']) {
      expect(texte).toContain(`Disallow: ${chemin}\n`);
      expect(texte).toContain(`Disallow: /en${chemin}\n`);
    }
    expect(texte).toContain('Sitemap: https://bailleurnet.com/sitemap.xml');
  });
});
