import { Component, inject, signal, input, output, ChangeDetectionStrategy } from '@angular/core';

import { Rodada } from '@domain/sala/sala.model';
import { Exportacao } from './exportacao/exportacao';
import { ListaRodadas } from './lista/lista-rodadas';
import { DetalheRodada } from './detalhe/detalhe-rodada';

@Component({
    selector: 'app-historico',
    imports: [ListaRodadas, DetalheRodada],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './historico.html'
})
export class Historico {
  readonly rodadas = input<Rodada[]>([]);
  readonly donoId = input<string>('');
  readonly rodadaSelecionada = input<Rodada>();
  readonly codigoSala = input<string>('');

  readonly selecionarRodada = output<Rodada>();
  readonly voltarParaLista = output<void>();

  // Estados para controle de exportação
  exportandoPNG = signal(false);
  exportandoPDF = signal(false);

  private exportacaoService = inject(Exportacao);

  async aoExportarRodada(): Promise<void> {
    const rodada = this.rodadaSelecionada();
    if (!rodada) return;

    try {
      this.exportandoPNG.set(true);
      await this.exportacaoService.exportarRodadaParaPNG(rodada, this.codigoSala());
    } catch (error) {
      console.error('Erro durante a exportação:', error);
    } finally {
      this.exportandoPNG.set(false);
    }
  }

  async exportarHistoricoCompleto(): Promise<void> {
    const rodadas = this.rodadas();
    if (rodadas.length === 0) return;

    try {
      this.exportandoPDF.set(true);

      await this.exportacaoService.exportarHistoricoParaPDF(rodadas, this.donoId());
    } catch (error) {
      console.error('Erro ao exportar historico completo:', error);
    } finally {
      this.exportandoPDF.set(false);
    }
  }
}
