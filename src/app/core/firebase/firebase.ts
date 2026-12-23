import { inject, InjectionToken } from '@angular/core';
import { environment } from '@environments/environment';
import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import { connectFirestoreEmulator, Firestore, getFirestore } from 'firebase/firestore';

const FIREBASE_APP = new InjectionToken<FirebaseApp>('FirebaseApp', {
  factory: () => initializeApp(environment.firebase),
});

export const AUTH = new InjectionToken<Auth>('Auth', {
  factory: () => {
    const auth = initializeAuth(inject(FIREBASE_APP), {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    });
    if (environment.emuladores) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    return auth;
  },
});

export const FIRESTORE = new InjectionToken<Firestore>('Firestore', {
  factory: () => {
    const firestore = getFirestore(inject(FIREBASE_APP));
    if (environment.emuladores) connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
    return firestore;
  },
});
