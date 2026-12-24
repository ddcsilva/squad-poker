import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, numberAttribute } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Botao } from '@shared/ui/botao/botao';
import { FalhaAoCarregar } from '@shared/ui/falha-ao-carregar/falha-ao-carregar';
import { Icone } from '@shared/ui/icone/icone';
import { PontuacaoFinal } from '../../resultado/pontuacao-final';
import { ResultadoVotacao } from '../../resultado/resultado-votacao';
import { SalaStore } from '../../sala-store';
import { prepararExportacao } from '../exportacao/exportacao';

@Component({
  selector: 'app-detalhe-rodada',
  imports: [Botao, DatePipe, FalhaAoCarregar, Icone, PontuacaoFinal, ResultadoVotacao, RouterLink],
  templateUrl: './detalhe-rodada.html',
})
export class DetalheRodada {
  protected readonly store = inject(SalaStore);

  /** Vem do endereço: /sala/:codigo/historico/:numero. */
  readonly numero = input.required({ transform: numberAttribute });

  protected readonly rodada = computed(() => this.store.rodadas().find(({ numero }) => numero === this.numero()));
  protected readonly exportacao = prepararExportacao(async () => {
    const { baixarImagem } = await import('../exportacao/imagem-rodada');
    await baixarImagem(this.rodada()!, this.store.sala()!);
  }, 'Não foi possível gerar a imagem. Tente de novo.');
}
