import { Component, input } from '@angular/core';
import { ValorCarta } from '@shared/ui/carta-poker/valor-carta';

@Component({
  selector: 'app-pontuacao-final',
  imports: [ValorCarta],
  template: `
    <p
      class="carta-vira grid aspect-5/7 place-items-center rounded-xl bg-marca text-5xl font-medium text-white tabular-nums">
      <app-valor-carta [valor]="pontuacao() || '–'" />
    </p>
    <p class="mt-2 text-center text-sm font-medium">Pontuação final</p>
  `,
  host: { class: 'block w-28 shrink-0' },
})
export class PontuacaoFinal {
  readonly pontuacao = input.required<string>();
}
