import { Component, inject } from '@angular/core';
import { Icone } from '@shared/ui/icone/icone';
import { Conexao } from './conexao';

/** Faixa no topo da página enquanto não houver internet. */
@Component({
  selector: 'app-sem-conexao',
  imports: [Icone],
  template: `
    <div role="status">
      @if (!conexao.online()) {
        <p class="flex items-center justify-center gap-2 bg-texto px-4 py-2 text-center text-sm font-medium text-fundo">
          <app-icone nome="alerta" />
          <span>Sem conexão com a internet. A tela pode estar desatualizada.</span>
        </p>
      }
    </div>
  `,
})
export class SemConexao {
  protected readonly conexao = inject(Conexao);
}
