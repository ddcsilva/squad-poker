import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { acompanharFocoNaNavegacao } from '@core/foco/foco-na-navegacao';
import { AtualizacaoDisponivel } from '@core/pwa/atualizacao-disponivel';
import { StatusConexao } from '@core/pwa/status-conexao';
import { ListaAvisos } from '@shared/ui/avisos/lista-avisos';
import { Confirmacao } from '@shared/ui/dialogo/confirmacao';

@Component({
  selector: 'app-root',
  imports: [AtualizacaoDisponivel, Confirmacao, ListaAvisos, RouterOutlet, StatusConexao],
  template: `
    <router-outlet />
    <app-status-conexao />
    <app-atualizacao-disponivel />
    <app-lista-avisos />
    <app-confirmacao />
  `,
})
export class App {
  constructor() {
    acompanharFocoNaNavegacao();
  }
}
