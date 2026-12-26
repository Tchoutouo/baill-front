import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withI18nSupport, withIncrementalHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { credentialsInterceptor, erreursInterceptor, serveurInterceptor } from './api/intercepteurs';
import { routes } from './app.routes';
import { InstallationService } from './commun/installation.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideClientHydration(withI18nSupport(), withIncrementalHydration()),
    // Dans cet ordre : erreursInterceptor reçoit aussi le délai dépassé de serveurInterceptor.
    provideHttpClient(withInterceptors([erreursInterceptor, serveurInterceptor, credentialsInterceptor])),
    // Hors du serveur de développement : enregistré quand l'app est stable, ou au plus tard après 30 secondes.
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
    // Créé dès le démarrage : Chrome n'envoie l'invite d'installation qu'une fois par page chargée.
    provideAppInitializer(() => {
      inject(InstallationService);
    }),
  ],
};
