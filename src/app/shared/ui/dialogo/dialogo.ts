import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';

import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '../icone/icones';

@Component({
    selector: 'app-dialogo',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './dialogo.html'
})
export class Dialogo {
  private iconesService = inject(Icones);

  readonly visivel = input(false);
  readonly titulo = input('');
  readonly fechar = output<void>();

  get iconeFechar(): SafeHtml {
    return this.iconesService.iconeFechar;
  }

  fecharModal() {
    // TODO: The 'emit' function requires a mandatory void argument
    this.fechar.emit();
  }
}
