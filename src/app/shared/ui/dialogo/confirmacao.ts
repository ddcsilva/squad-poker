import { Component, inject } from '@angular/core';
import { Botao } from '../botao/botao';
import { Confirmacoes } from './confirmacoes';
import { Dialogo } from './dialogo';

@Component({
  selector: 'app-confirmacao',
  imports: [Botao, Dialogo],
  template: `
    @if (confirmacoes.pergunta(); as pergunta) {
      <app-dialogo #dialogo [titulo]="pergunta.titulo" (fechou)="confirmacoes.responder($event === 'sim')">
        <p class="text-texto-suave">{{ pergunta.mensagem }}</p>
        <div class="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" appBotao="secundario" (click)="dialogo.fechar()">Cancelar</button>
          <button type="button" [appBotao]="pergunta.perigo ? 'perigo' : 'primario'" (click)="dialogo.fechar('sim')">
            {{ pergunta.confirmar }}
          </button>
        </div>
      </app-dialogo>
    }
  `,
})
export class Confirmacao {
  protected readonly confirmacoes = inject(Confirmacoes);
}
