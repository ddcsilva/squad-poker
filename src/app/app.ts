import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ListaAvisos } from '@shared/ui/avisos/lista-avisos';
import { StatusConexao } from '@core/pwa/status-conexao';
import { AtualizacaoDisponivel } from '@core/pwa/atualizacao-disponivel';
import { Atualizacao } from '@core/pwa/atualizacao';

@Component({
  selector: 'app-root',
  imports: [ListaAvisos, RouterOutlet, StatusConexao, AtualizacaoDisponivel],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <router-outlet></router-outlet>
    <app-status-conexao></app-status-conexao>
    <app-atualizacao-disponivel></app-atualizacao-disponivel>
    <app-lista-avisos></app-lista-avisos>
  `,
})
export class App {
  private atualizacaoService = inject(Atualizacao);
}
