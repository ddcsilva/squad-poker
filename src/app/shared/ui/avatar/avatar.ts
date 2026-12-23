import { Component, computed, input } from '@angular/core';

/** Inicial do nome sobre a cor da pessoa. Decorativo: o nome aparece ao lado. */
@Component({
  selector: 'app-avatar',
  template: `{{ inicial() }}`,
  host: {
    class: 'grid size-9 shrink-0 place-items-center rounded-full font-medium text-white',
    'aria-hidden': 'true',
    '[style.background-color]': 'cor()',
  },
})
export class Avatar {
  readonly nome = input.required<string>();
  readonly cor = input.required<string>();

  protected readonly inicial = computed(() => Array.from(this.nome())[0]?.toUpperCase());
}
