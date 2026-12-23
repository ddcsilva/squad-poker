import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-sala-carregamento',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './sala-carregamento.html'
})
export class SalaCarregamento {
  readonly carregando = input<boolean>(false);
  readonly erro = input<string>();

  readonly voltar = output<void>();
}
