import { Component, computed, input } from '@angular/core';
import { Icone } from '../icone/icone';
import { ValorCarta } from './valor-carta';

/**
 * Frente de uma carta de Planning Poker. A largura vem de quem a usa; os índices de canto e o
 * tamanho do valor escalam sozinhos via container query, mantendo sempre a proporção de baralho.
 */
@Component({
  selector: 'app-carta-poker',
  imports: [Icone, ValorCarta],
  template: `
    <span
      aria-hidden="true"
      class="pointer-events-none absolute border"
      [class]="classesMoldura()"
      [attr.data-valor]="mostrarCantoTexto() ? valor() : null">
      @if (mostrarCantoCafe()) {
        <app-icone nome="cafe" aria-hidden="true" class="absolute top-[5cqi] left-[7cqi] text-[15cqi] opacity-70" />
        <app-icone
          nome="cafe"
          aria-hidden="true"
          class="absolute right-[7cqi] bottom-[5cqi] rotate-180 text-[15cqi] opacity-70" />
      }
    </span>
    <app-valor-carta class="leading-none" [class]="longo() ? 'text-[30cqi]' : 'text-[44cqi]'" [valor]="valor()" />
  `,
  host: {
    class:
      'relative grid aspect-5/7 place-items-center border font-semibold tabular-nums select-none [container-type:inline-size] transition-[border-color,background-color,box-shadow,color] duration-200',
    '[class]': 'classesHost()',
  },
})
export class CartaPoker {
  readonly valor = input.required<string>();
  readonly destaque = input(false);
  readonly selecionada = input(false);
  /** Para miniaturas (como o histórico), sem índices nos cantos. */
  readonly compacta = input(false);

  protected readonly especial = computed(() => this.valor() === '?' || this.valor() === '☕');
  protected readonly longo = computed(() => this.valor().length > 2);
  private readonly mostrarCantos = computed(() => !this.compacta() && this.valor() !== '–');
  protected readonly mostrarCantoTexto = computed(() => this.mostrarCantos() && this.valor() !== '☕');
  protected readonly mostrarCantoCafe = computed(() => this.mostrarCantos() && this.valor() === '☕');

  protected readonly classesHost = computed(() => {
    const raio = this.compacta() ? 'rounded-lg' : 'rounded-xl';
    if (this.selecionada()) {
      return `${raio} border-marca-forte bg-linear-to-b from-marca to-marca-forte text-white shadow-lg shadow-marca/25`;
    }
    if (this.destaque()) {
      return `${raio} border-marca-texto bg-nevoa/85 text-marca-texto shadow-sm`;
    }
    if (this.especial()) {
      return `${raio} border-borda bg-carta-especial text-texto shadow-xs`;
    }
    return `${raio} border-borda bg-superficie text-texto shadow-xs`;
  });

  protected readonly classesMoldura = computed(() => {
    const base = this.compacta()
      ? 'inset-[3px] rounded-[calc(var(--radius-lg)-2px)]'
      : 'inset-[4px] rounded-[calc(var(--radius-xl)-3px)]';
    const tracejada = this.especial() && !this.selecionada() ? ' border-dashed' : '';
    const canto = this.mostrarCantoTexto() ? ' carta-canto' : '';
    if (this.selecionada()) return `${base} border-white/25${canto}`;
    if (this.destaque()) return `${base} border-marca-texto/25${tracejada}${canto}`;
    return `${base} border-carta-moldura${tracejada}${canto}`;
  });
}
