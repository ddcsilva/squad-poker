import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';

import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '../icone/icones';

@Component({
    selector: 'app-carta-poker',
    imports: [],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './carta-poker.html'
})
export class CartaPoker {
  private iconesService = inject(Icones);

  readonly valor = input.required<string>();
  readonly selecionado = input(false);
  readonly desabilitado = input(false);
  readonly selecionar = output<string>();

  get iconeSelecionado(): SafeHtml {
    return this.iconesService.iconeSelecionado;
  }
}
