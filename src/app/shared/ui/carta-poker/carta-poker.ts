import { Component, input } from '@angular/core';
import { ValorCarta } from './valor-carta';

/** Frente de uma carta. A largura e o tamanho do número vêm de quem a usa; a proporção é sempre a de um baralho. */
@Component({
  selector: 'app-carta-poker',
  imports: [ValorCarta],
  template: `<app-valor-carta [valor]="valor()" />`,
  host: {
    class: 'grid aspect-5/7 place-items-center rounded-lg border font-medium tabular-nums',
    '[class]': 'destaque() ? "border-marca-texto bg-nevoa text-marca-texto" : "border-borda bg-superficie"',
  },
})
export class CartaPoker {
  readonly valor = input.required<string>();
  readonly destaque = input(false);
}
