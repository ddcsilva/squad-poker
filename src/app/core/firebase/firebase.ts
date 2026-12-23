import { EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';
import { FirebaseApp, FirebaseOptions, initializeApp } from 'firebase/app';
import { Firestore, getFirestore } from 'firebase/firestore';

const FIREBASE_APP = new InjectionToken<FirebaseApp>('FirebaseApp');

export const FIRESTORE = new InjectionToken<Firestore>('Firestore');

export function provideFirebase(opcoes: FirebaseOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: FIREBASE_APP, useFactory: () => initializeApp(opcoes) },
    { provide: FIRESTORE, useFactory: () => getFirestore(inject(FIREBASE_APP)) },
  ]);
}
