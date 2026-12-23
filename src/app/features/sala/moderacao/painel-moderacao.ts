import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

import { ControlesModeracao } from './controles-moderacao';

@Component({
    selector: 'app-painel-moderacao',
    imports: [ControlesModeracao],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './painel-moderacao.html'
})
export class PainelModeracao {
  readonly ehModerador = input<boolean>(false);
  readonly votosRevelados = input<boolean>(false);
  readonly descricaoNovaRodada = input<string>('');
  readonly processando = input<boolean>(false);
  readonly temEmpate = input<boolean>(false);
  readonly participantesQueVotaram = input<number>(0);
  readonly totalParticipantes = input<number>(0); // 🆕 Novo input

  readonly revelarVotos = output<void>();
  readonly reiniciarVotacao = output<void>();
  readonly descricaoMudou = output<string>();
  readonly criarNovaRodada = output<void>();
  readonly encerrarSala = output<void>();
}
