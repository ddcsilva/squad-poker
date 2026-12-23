import { ApplicationConfig, provideZonelessChangeDetection, isDevMode } from '@angular/core';
import { provideRouter } from '@angular/router';
import { DatePipe } from '@angular/common';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { provideFirebase } from '@core/firebase/firebase';
import { SALA_REPOSITORY } from '@domain/sala/sala-repository.token';
import { FirestoreSalaRepository } from '@domain/sala/firestore-sala-repository';
import { USUARIO_REPOSITORY } from '@core/sessao/usuario-repository.token';
import { LocalStorageUsuarioRepository } from '@core/sessao/local-storage-usuario-repository';
import { provideServiceWorker } from '@angular/service-worker';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideFirebase(environment.firebase),
    { provide: SALA_REPOSITORY, useClass: FirestoreSalaRepository },
    { provide: USUARIO_REPOSITORY, useClass: LocalStorageUsuarioRepository },
    DatePipe,
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
