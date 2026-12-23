import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import { AtualizacaoService } from '../../../core/services/atualizacao.service';

@Component({
    selector: 'app-atualizacao-disponivel',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './atualizacao-disponivel.component.html'
})
export class AtualizacaoDisponivelComponent {
  atualizacaoService = inject(AtualizacaoService);

  atualizar(): void {
    this.atualizacaoService.atualizarParaNovaVersao();
  }
}
