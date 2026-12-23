import { Component, computed, input, linkedSignal } from '@angular/core';
import { ValorCarta } from '@shared/ui/carta-poker/valor-carta';

@Component({
  selector: 'app-pontuacao-final',
  imports: [ValorCarta],
  template: `
    <p
      class="[container-type:inline-size] relative grid aspect-5/7 place-items-center rounded-[10px] border border-marca bg-marca font-semibold text-white tabular-nums shadow-sm select-none">
      @for (valor of [exibido()]; track valor) {
        <app-valor-carta
          class="leading-none"
          [class]="exibido().length > 4 ? 'text-[26cqi]' : longo() ? 'text-[30cqi]' : 'text-[44cqi]'"
          [valor]="valor"
          [class.atualizar-valor]="mudou()" />
      }
    </p>
    <p
      class="mt-2 text-center text-xs font-medium sm:text-sm [@media(max-height:30rem)]:mt-1 [@media(max-height:30rem)]:text-xs">
      Pontuação final
    </p>
  `,
  host: { class: 'block' },
  styles: `
    .atualizar-valor {
      animation: atualizar 180ms ease-out;
    }
    @keyframes atualizar {
      from {
        opacity: 0.6;
        transform: translateY(2px);
      }
    }
  `,
})
export class PontuacaoFinal {
  readonly pontuacao = input.required<string>();

  protected readonly exibido = computed(() => this.pontuacao() || '–');
  // O primeiro valor já acompanha a revelação da rodada.
  protected readonly mudou = linkedSignal<string, boolean>({
    source: this.exibido,
    computation: (_, anterior) => !!anterior,
  });
  protected readonly longo = computed(() => this.exibido().length > 2);
}
