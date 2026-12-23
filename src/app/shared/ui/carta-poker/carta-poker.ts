import { Component, computed, input } from '@angular/core';
import { TRACO_CAFE } from './desenhos';

/** Cada face é um SVG local. A carta herda as cores do tema e não depende de requisições de imagem. */
@Component({
  selector: 'app-carta-poker',
  template: `
    <svg
      viewBox="0 0 100 140"
      class="pointer-events-none absolute inset-0 size-full"
      fill="currentColor"
      role="img"
      [attr.aria-label]="valor() === '☕' ? 'Café' : valor()">
      @if (!compacta() && valor() !== '–') {
        <g [class]="selecionada() ? '' : 'text-marca-texto'" fill="currentColor" opacity=".8">
          @for (canto of cantos; track canto) {
            <g [attr.transform]="canto">
              <rect x="1" y="2" width="6" height="10" rx="1.6" transform="rotate(-19 4 7)" opacity=".45" />
              <rect x="5" y="2" width="6" height="10" rx="1.6" transform="rotate(12 8 7)" />
            </g>
          }
        </g>
      }
      @if (valor() === '☕') {
        <path
          [attr.d]="cafe"
          transform="translate(28 49) scale(1.8)"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round" />
      } @else {
        <text x="50" y="70" dy=".35em" text-anchor="middle" font-weight="640" [attr.font-size]="tamanho()">
          {{ valor() }}
        </text>
      }
      @if (selecionada()) {
        <path
          class="marca-escolha"
          pathLength="1"
          d="m76 17 4.5 4.5 9-10"
          fill="none"
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
          stroke-linejoin="round" />
      }
    </svg>
  `,
  host: {
    class:
      'relative block aspect-5/7 border tabular-nums select-none transition-[border-color,background-color,box-shadow,color,translate,scale] duration-150',
    '[class]': 'classesHost()',
  },
})
export class CartaPoker {
  readonly valor = input.required<string>();
  readonly destaque = input(false);
  readonly selecionada = input(false);
  readonly compacta = input(false);

  protected readonly cafe = TRACO_CAFE;
  protected readonly cantos = ['translate(9 8) scale(1.2)', 'translate(91 132) rotate(180) scale(1.2)'];

  /** A pontuação final do histórico também aceita valores como 12,5 e 99,99. */
  protected readonly tamanho = computed(() => {
    const comprimento = this.valor().length;
    if (comprimento > 2) return Math.min(38, Math.floor(136 / comprimento));
    return this.compacta() ? 52 : 46;
  });

  protected readonly classesHost = computed(() => {
    const raio = this.compacta() ? 'rounded-md' : 'rounded-[10px]';
    if (this.selecionada()) {
      return `${raio} border-marca bg-marca text-white shadow-md forced-colors:forced-color-adjust-none forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]`;
    }
    if (this.destaque()) return `${raio} border-marca-texto bg-nevoa text-marca-texto shadow-xs`;
    return `${raio} border-borda bg-superficie text-texto shadow-xs`;
  });
}
