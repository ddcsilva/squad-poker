import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Squad Poker',
    loadComponent: () => import('@features/entrada/entrada').then(m => m.Entrada),
  },
  { path: 'sala/:codigo', loadChildren: () => import('@features/sala/sala.routes').then(m => m.rotasDaSala) },
  { path: '**', redirectTo: '' },
];
