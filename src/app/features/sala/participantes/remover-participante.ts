import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

import { Confirmacao } from '@shared/ui/dialogo/confirmacao';

@Component({
    selector: 'app-remover-participante',
    imports: [Confirmacao],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './remover-participante.html'
})
export class RemoverParticipante {
  readonly visivel = input<boolean>(false);

  readonly confirmar = output<void>();
  readonly cancelar = output<void>();
  readonly fechar = output<void>();
}
