import { Component, input } from '@angular/core';
import { Icone } from '../icone/icone';

/** Valor de uma carta. O café é desenhado, para seguir a cor e o traço do restante da tela. */
@Component({
  selector: 'app-valor-carta',
  imports: [Icone],
  template: `
    @if (valor() === '☕') {
      <app-icone nome="cafe" />
      @if (!decorativo()) {
        <span class="sr-only">Café</span>
      }
    } @else {
      {{ valor() }}
    }
  `,
})
export class ValorCarta {
  readonly valor = input.required<string>();
  readonly decorativo = input(false);
}
