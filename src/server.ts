import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import compression from 'compression';
import express from 'express';
import { join } from 'node:path';
import { apiInterne } from './app/config';
import { ipVisiteur } from './app/serveur/ip';
import { planDuSiteDepuisApi, robotsTxt } from './app/serveur/plan-du-site';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

// Pages et fichiers compressés, avant tout le reste.
app.use(compression());

// Derrière le proxy (nginx, Docker), req.ip est l'adresse du visiteur, lue dans X-Forwarded-For.
// PROXIES_DE_CONFIANCE suit la syntaxe « trust proxy » d'Express ; par défaut, les adresses locales et privées.
app.set('trust proxy', process.env['PROXIES_DE_CONFIANCE'] ?? 'loopback, linklocal, uniquelocal');

// Plan du site et robots.txt, avant les fichiers et le rendu d'Angular.
app.get('/sitemap.xml', async (_req, res) => {
  const xml = await planDuSiteDepuisApi(apiInterne(process.env, BN_API_URL), BN_SITE_URL);
  if (xml === null) {
    console.warn("sitemap.xml : l'API ne répond pas, réponse 503.");
    res.status(503).set('Cache-Control', 'no-store').type('text/plain').send('Plan du site momentanément indisponible.');
    return;
  }
  res.set({ 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }).send(xml);
});

app.get('/robots.txt', (_req, res) => {
  res.set('Content-Type', 'text/plain; charset=utf-8').send(robotsTxt(BN_SITE_URL));
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  // REQUEST_CONTEXT : l'adresse du visiteur, transmise à l'API par serveurInterceptor.
  angularApp
    .handle(req, { ip: ipVisiteur(req.ip) })
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
