import { Component, inject } from '@angular/core';
import { Conexao } from './conexao';

/** Faixa no topo da página enquanto não houver internet. */
@Component({
  selector: 'app-sem-conexao',
  template: `
    <div role="status">
      @if (!conexao.online()) {
        <p class="bg-texto px-4 py-2 text-center text-fundo">
          Sem conexão com a internet. A tela pode estar desatualizada.
        </p>
      }
    </div>
  `,
})
export class SemConexao {
  protected readonly conexao = inject(Conexao);
}
