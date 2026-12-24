import { Component, input, output } from '@angular/core';
import { Botao } from '../botao/botao';

/** Ocupa o lugar do conteúdo que não carregou e oferece uma nova tentativa. */
@Component({
  selector: 'app-falha-ao-carregar',
  imports: [Botao],
  host: { class: 'block rounded-xl border border-borda bg-nevoa/40 p-6 text-center', role: 'alert' },
  template: `
    <p class="font-medium">{{ mensagem() }}</p>
    <button appBotao="secundario" type="button" class="mt-4" (click)="tentarDeNovo.emit()">Tentar de novo</button>
  `,
})
export class FalhaAoCarregar {
  readonly mensagem = input.required<string>();
  readonly tentarDeNovo = output();
}
