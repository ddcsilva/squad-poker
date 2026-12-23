import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';


@Component({
    selector: 'app-abas-sala',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './abas-sala.html'
})
export class AbasSala {
  readonly mostrandoHistorico = input<boolean>(false);
  readonly alternarVisualizacao = output<boolean>();
}
