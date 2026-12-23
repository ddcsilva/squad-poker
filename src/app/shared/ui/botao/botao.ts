import { booleanAttribute, Component, computed, ElementRef, inject, input } from '@angular/core';
import { Icone } from '../icone/icone';

const VARIANTES = {
  primario: 'bg-marca text-white hover:bg-marca-forte',
  secundario: 'border border-contorno hover:bg-nevoa',
  discreto: 'text-marca-texto hover:bg-marca/10',
  perigo: 'bg-perigo text-white hover:bg-perigo-forte',
  'perigo-discreto': 'text-perigo-texto hover:bg-perigo/10',
};

/**
 * Inativo, o botão recusa a ação mas continua em foco (`aria-disabled`): com o `disabled` nativo,
 * quem usa teclado perderia o lugar na página a cada ação em andamento.
 */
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
    '[attr.aria-disabled]': 'inativo() || null',
    '[attr.aria-busy]': 'ocupado() || null',
  },
})
export class Botao {
  readonly appBotao = input<keyof typeof VARIANTES | ''>('');
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Desabilita o botão e mostra que a ação está em andamento. */
  readonly ocupado = input(false);

  protected readonly inativo = computed(() => this.disabled() || this.ocupado());
  protected readonly classes = computed(
    () =>
      'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-medium transition-[color,background-color,border-color,transform] active:scale-[0.98] aria-disabled:pointer-events-none aria-disabled:opacity-60 aria-disabled:active:scale-100 ' +
      VARIANTES[this.appBotao() || 'primario']
  );

  constructor() {
    // Na captura, para chegar antes do (click) de quem usa o botão e do envio de formulários.
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.addEventListener(
      'click',
      evento => {
        if (!this.inativo()) return;
        evento.preventDefault();
        evento.stopImmediatePropagation();
      },
      { capture: true }
    );
  }
}
