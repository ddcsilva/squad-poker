import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';

import { Router } from '@angular/router';

@Component({
    selector: 'app-sala-carregamento',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './sala-carregamento.html'
})
export class SalaCarregamento {
  readonly carregando = input<boolean>(false);
  readonly erro = input<string | null>(null);

  readonly voltar = output<void>();

  router = inject(Router);
}
