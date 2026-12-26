/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Démarré dans la tâche suivante : l'évaluation du script et le démarrage d'Angular font deux tâches au lieu d'une,
// et un téléphone d'entrée de gamme reste bloqué moins longtemps (chaque tâche compte au-delà de 50 ms). Les gestes
// faits entre-temps sont rejoués à l'hydratation.
setTimeout(() => bootstrapApplication(App, appConfig).catch((err) => console.error(err)));
