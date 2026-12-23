import { Component, inject, signal, input, output, ChangeDetectionStrategy } from '@angular/core';

import { HistoricoRodada } from '../../../../core/models/sala.model';
import { ExportacaoService } from '../../../../core/services/exportacao.service';
import { HistoricoListaComponent } from './historico-lista/historico-lista.component';
import { HistoricoDetalhesComponent } from './historico-detalhes/historico-detalhes.component';

@Component({
    selector: 'app-historico',
    imports: [HistoricoListaComponent, HistoricoDetalhesComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './historico.component.html'
})
export class HistoricoComponent {
  readonly historicoRodadas = input<HistoricoRodada[]>([]);
  readonly nomeDono = input<string>('');
  readonly rodadaSelecionada = input<HistoricoRodada | null>(null);
  readonly codigoSala = input<string>('');

  readonly selecionarRodada = output<HistoricoRodada>();
  readonly voltarParaLista = output<void>();

  // Estados para controle de exportação
  exportandoPNG = signal(false);
  exportandoPDF = signal(false);

  private exportacaoService = inject(ExportacaoService);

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
    const historicoRodadas = this.historicoRodadas();
    if (historicoRodadas.length === 0) return;

    try {
      this.exportandoPDF.set(true);

      await this.exportacaoService.exportarHistoricoParaPDF(historicoRodadas, this.nomeDono());
    } catch (error) {
      console.error('Erro ao exportar historico completo:', error);
    } finally {
      this.exportandoPDF.set(false);
    }
  }
}
