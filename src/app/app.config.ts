import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withEventReplay, withI18nSupport } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { credentialsInterceptor, erreursInterceptor, serveurInterceptor } from './api/intercepteurs';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideClientHydration(withI18nSupport(), withEventReplay()),
    // Dans cet ordre : erreursInterceptor reçoit aussi le délai dépassé de serveurInterceptor.
    provideHttpClient(withInterceptors([erreursInterceptor, serveurInterceptor, credentialsInterceptor])),
  ],
};
