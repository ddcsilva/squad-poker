import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { acompanharFocoNaNavegacao } from '@core/foco/foco-na-navegacao';
import { acompanharVersoes } from '@core/pwa/atualizacao';
import { Instalacao } from '@core/pwa/instalacao';
import { SemConexao } from '@core/pwa/sem-conexao';
import { ListaAvisos } from '@shared/ui/avisos/lista-avisos';
import { Confirmacao } from '@shared/ui/dialogo/confirmacao';

@Component({
  selector: 'app-root',
  host: { class: 'flex min-h-dvh flex-col' },
  imports: [Confirmacao, ListaAvisos, RouterOutlet, SemConexao],
  template: `
    <app-sem-conexao />
    <router-outlet />
    <app-lista-avisos />
    <app-confirmacao />
  `,
})
export class App {
  constructor() {
    acompanharFocoNaNavegacao();
    acompanharVersoes();
    // Começa a ouvir já: o navegador pode oferecer a instalação antes de a tela inicial carregar.
    inject(Instalacao);
  }
}
