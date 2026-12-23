import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';

import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';

@Component({
    selector: 'app-sala-encerrada',
    imports: [],
    templateUrl: './sala-encerrada.html',
    changeDetection: ChangeDetectionStrategy.Eager
})
export class SalaEncerrada {
  private iconesService = inject(Icones);

  readonly titulo = input<string>('Sala Encerrada');
  readonly mensagem = input<string>('Esta sala foi encerrada pelo moderador.\nObrigado por participar!');
  readonly mostrarBotaoVoltar = input<boolean>(false);

  readonly voltar = output<void>();

  get iconeEncerrado(): SafeHtml {
    return this.iconesService.iconeEncerrado;
  }

  aoVoltar(): void {
    // TODO: The 'emit' function requires a mandatory void argument
    this.voltar.emit();
  }
}
