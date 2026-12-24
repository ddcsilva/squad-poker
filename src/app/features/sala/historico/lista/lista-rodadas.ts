import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ajusteDaRodada } from '@domain/sala/pontuacao';
import { somarPontuacoes } from '@domain/sala/votacao';
import { Botao } from '@shared/ui/botao/botao';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';
import { FalhaAoCarregar } from '@shared/ui/falha-ao-carregar/falha-ao-carregar';
import { Icone } from '@shared/ui/icone/icone';
import { SalaStore } from '../../sala-store';
import { prepararExportacao } from '../exportacao/exportacao';

@Component({
  selector: 'app-lista-rodadas',
  imports: [Botao, CartaPoker, DatePipe, FalhaAoCarregar, Icone, RouterLink],
  templateUrl: './lista-rodadas.html',
})
export class ListaRodadas {
  protected readonly store = inject(SalaStore);

  protected readonly recentes = computed(() =>
    [...this.store.rodadas()].reverse().map(rodada => ({ ...rodada, indicador: ajusteDaRodada(rodada)?.rotulo }))
  );
  protected readonly resumoTotal = computed(() => {
    const rodadas = this.store.rodadas();
    const { consideradas, formatado } = somarPontuacoes(rodadas.map(rodada => rodada.pontuacaoFinal));
    const qtd = `${rodadas.length} ${rodadas.length === 1 ? 'rodada' : 'rodadas'}`;
    return consideradas > 0 ? `${qtd} • ${formatado} pts no total` : qtd;
  });
  protected readonly exportacao = prepararExportacao(async () => {
    const { baixarPdf } = await import('../exportacao/pdf-historico');
    await baixarPdf(this.store.rodadas(), this.store.sala()!, this.store.aRefinar());
  }, 'Não foi possível gerar o PDF. Tente de novo.');
}
