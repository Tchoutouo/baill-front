import { HTTP_TRANSFER_CACHE_ORIGIN_MAP } from '@angular/common/http';
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { API_BASE, apiInterne, carteOrigines } from './config';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // Le serveur appelle l'API par le réseau interne (API_URL_INTERNE, « http://web » dans le docker-compose).
    { provide: API_BASE, useFactory: () => apiInterne(process.env, BN_API_URL) },
    // Les chemins /api/v1 sont les mêmes des deux côtés : le navigateur réutilise les réponses reçues par le serveur.
    { provide: HTTP_TRANSFER_CACHE_ORIGIN_MAP, useFactory: () => carteOrigines(apiInterne(process.env, BN_API_URL), BN_API_URL) },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
