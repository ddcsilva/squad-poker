import { Routes } from '@angular/router';
import { DetalheRodada } from './historico/detalhe/detalhe-rodada';
import { ListaRodadas } from './historico/lista/lista-rodadas';
import { Sala } from './sala';
import { Votacao } from './votacao/votacao';

export const rotasDaSala: Routes = [
  {
    path: '',
    component: Sala,
    children: [
      { path: '', component: Votacao, title: 'Votação | Squad Poker' },
      { path: 'historico', component: ListaRodadas, title: 'Histórico | Squad Poker' },
      { path: 'historico/:numero', component: DetalheRodada, title: 'Rodada concluída | Squad Poker' },
    ],
  },
];
