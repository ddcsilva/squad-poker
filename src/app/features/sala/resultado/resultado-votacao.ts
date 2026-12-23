import { Component, computed, input } from '@angular/core';
import { VotoDaRodada } from '@domain/sala/sala.model';
import { apurar, descreverApuracao, ehConsenso } from '@domain/sala/votacao';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';
import { ValorCarta } from '@shared/ui/carta-poker/valor-carta';
import { Icone } from '@shared/ui/icone/icone';

/** Resumo, distribuição e cartas de uma votação. A pontuação final entra como conteúdo. */
@Component({
  selector: 'app-resultado-votacao',
  imports: [CartaPoker, Icone, ValorCarta],
  templateUrl: './resultado-votacao.html',
})
export class ResultadoVotacao {
  readonly votos = input.required<readonly VotoDaRodada[]>();

  private readonly apuracao = computed(() => apurar(this.votos().map(({ valor }) => valor)));
  protected readonly maisVotadas = computed(() => this.apuracao().maisVotadas);
  protected readonly resumo = computed(() => descreverApuracao(this.apuracao()));
  protected readonly consenso = computed(() => ehConsenso(this.apuracao()));

  protected readonly atrasoDoResumo = computed(() => this.atrasoDaCarta(this.votos().length + 4));

  protected readonly barras = computed(() => {
    const { distribuicao } = this.apuracao();
    const maior = Math.max(...distribuicao.map(({ votos }) => votos));
    return distribuicao.map(({ carta, votos }) => ({ carta, votos, largura: (votos / maior) * 100 }));
  });

  /** As cartas viram em sequência; em times grandes, as últimas viram juntas para ninguém esperar. */
  protected atrasoDaCarta(posicao: number): string {
    return `${Math.min(posicao, 14) * 70}ms`;
  }
}
