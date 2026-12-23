import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import { Atualizacao } from './atualizacao';

@Component({
    selector: 'app-atualizacao-disponivel',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './atualizacao-disponivel.html'
})
export class AtualizacaoDisponivel {
  atualizacaoService = inject(Atualizacao);

  atualizar(): void {
    this.atualizacaoService.atualizarParaNovaVersao();
  }
}
