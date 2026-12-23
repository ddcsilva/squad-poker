import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';


@Component({
    selector: 'app-sala-alternar-layout',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './sala-alternar-layout.component.html'
})
export class SalaAlternarLayoutComponent {
  readonly mostrandoHistorico = input<boolean>(false);
  readonly alternarVisualizacao = output<boolean>();
}
