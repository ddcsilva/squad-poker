import { Component, inject } from '@angular/core';

import { Atualizacao } from './atualizacao';

@Component({
  selector: 'app-atualizacao-disponivel',
  templateUrl: './atualizacao-disponivel.html',
})
export class AtualizacaoDisponivel {
  atualizacaoService = inject(Atualizacao);

  atualizar(): void {
    this.atualizacaoService.atualizarParaNovaVersao();
  }
}
