import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Rodada } from '@domain/sala/sala.model';
import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';

@Component({
    selector: 'app-lista-rodadas',
    imports: [DatePipe],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './lista-rodadas.html'
})
export class ListaRodadas {
  private iconesService = inject(Icones);

  readonly rodadas = input<Rodada[]>([]);
  readonly exportandoPDF = input<boolean>(false);

  readonly selecionarRodada = output<Rodada>();
  readonly exportarHistorico = output<void>();

  get iconeDownload(): SafeHtml {
    return this.iconesService.iconeDownload;
  }

  get iconeCarregando(): SafeHtml {
    return this.iconesService.iconeCarregando;
  }

  trackByRodadaNumero(index: number, rodada: Rodada): number {
    return rodada.numero;
  }
}
