import { Component, computed, input } from '@angular/core';
import { ValorCarta } from '@shared/ui/carta-poker/valor-carta';
import { Icone } from '@shared/ui/icone/icone';

@Component({
  selector: 'app-pontuacao-final',
  imports: [Icone, ValorCarta],
  template: `
    <div [class]="consenso() ? 'consenso-pulso' : ''">
      <p
        class="[container-type:inline-size] carta-vira relative grid aspect-5/7 place-items-center rounded-xl border border-marca-forte bg-linear-to-b from-marca to-marca-forte font-semibold text-white tabular-nums shadow-md shadow-marca/25 select-none">
        <span
          aria-hidden="true"
          class="pointer-events-none absolute inset-[6px] rounded-[calc(var(--radius-xl)-5px)] border border-white/25"></span>
        <app-icone
          nome="espada"
          aria-hidden="true"
          class="pointer-events-none absolute top-[11cqi] left-[12cqi] text-[13cqi] opacity-70" />
        <app-icone
          nome="espada"
          aria-hidden="true"
          class="pointer-events-none absolute right-[12cqi] bottom-[11cqi] rotate-180 text-[13cqi] opacity-70" />
        <app-valor-carta class="leading-none" [class]="longo() ? 'text-[30cqi]' : 'text-[44cqi]'" [valor]="exibido()" />
      </p>
    </div>
    <p class="mt-2 text-center text-sm font-medium">Pontuação final</p>
  `,
  host: { class: 'block w-28 shrink-0' },
})
export class PontuacaoFinal {
  readonly pontuacao = input.required<string>();
  readonly consenso = input(false);

  protected readonly exibido = computed(() => this.pontuacao() || '–');
  protected readonly longo = computed(() => this.exibido().length > 2);
}
