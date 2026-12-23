import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, numberAttribute, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avisos } from '@shared/ui/avisos/avisos';
import { Botao } from '@shared/ui/botao/botao';
import { Icone } from '@shared/ui/icone/icone';
import { PontuacaoFinal } from '../../resultado/pontuacao-final';
import { ResultadoVotacao } from '../../resultado/resultado-votacao';
import { SalaStore } from '../../sala-store';

@Component({
  selector: 'app-detalhe-rodada',
  imports: [Botao, DatePipe, Icone, PontuacaoFinal, ResultadoVotacao, RouterLink],
  templateUrl: './detalhe-rodada.html',
})
export class DetalheRodada {
  protected readonly store = inject(SalaStore);
  private readonly avisos = inject(Avisos);

  /** Vem do endereço: /sala/:codigo/historico/:numero. */
  readonly numero = input.required({ transform: numberAttribute });

  protected readonly rodada = computed(() => this.store.rodadas().find(({ numero }) => numero === this.numero()));
  protected readonly exportando = signal(false);

  protected async exportar(): Promise<void> {
    this.exportando.set(true);
    try {
      const { baixarImagem } = await import('../exportacao/imagem-rodada');
      await baixarImagem(this.rodada()!, this.store.sala()!);
    } catch (erro) {
      console.error(erro);
      this.avisos.mostrar('Não foi possível gerar a imagem. Tente de novo.', { tipo: 'erro' });
    } finally {
      this.exportando.set(false);
    }
  }
}
