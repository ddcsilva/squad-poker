import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('@features/entrada/entrada').then(m => m.Entrada) },
  { path: 'sala/:codigo', loadComponent: () => import('@features/sala/sala').then(m => m.Sala) },
  { path: '**', redirectTo: '' },
];
