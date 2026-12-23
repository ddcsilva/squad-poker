import { booleanAttribute, Component, computed, input } from '@angular/core';
import { Icone } from '../icone/icone';

const VARIANTES = {
  primario: 'bg-marca text-white hover:bg-marca-forte',
  secundario: 'border border-contorno hover:bg-nevoa',
  discreto: 'text-marca-texto hover:bg-nevoa',
  perigo: 'bg-perigo text-white hover:bg-perigo-forte',
  'perigo-discreto': 'text-perigo-texto hover:bg-nevoa',
};

@Component({
  // eslint-disable-next-line @angular-eslint/component-selector -- mantém o elemento nativo, com foco e teclado
  selector: 'button[appBotao], a[appBotao]',
  imports: [Icone],
  template: `
    @if (ocupado()) {
      <app-icone nome="carregando" class="animate-spin" />
    }
    <ng-content />
  `,
  host: {
    '[class]': 'classes()',
    '[attr.disabled]': 'disabled() || ocupado() ? "" : null',
    '[attr.aria-busy]': 'ocupado() || null',
  },
})
export class Botao {
  readonly appBotao = input<keyof typeof VARIANTES | ''>('');
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Desabilita o botão e mostra que a ação está em andamento. */
  readonly ocupado = input(false);

  protected readonly classes = computed(
    () =>
      'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-medium transition-colors disabled:pointer-events-none disabled:opacity-60 ' +
      VARIANTES[this.appBotao() || 'primario']
  );
}
