import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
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
        <div class="mt-6 flex flex-wrap justify-end gap-3 max-sm:[&>button]:grow">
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

  constructor() {
    // A pergunta é sobre a página em que foi feita: sair dela conta como um "não".
    inject(Router)
      .events.pipe(
        filter(evento => evento instanceof NavigationStart),
        takeUntilDestroyed()
      )
      .subscribe(() => this.confirmacoes.responder(false));
  }
}
