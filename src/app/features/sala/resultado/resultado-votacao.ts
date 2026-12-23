import { Component, computed, input, signal } from '@angular/core';
import { descreverAjuste } from '@domain/sala/pontuacao';
import { Dialogo } from '@shared/ui/dialogo/dialogo';
import { AjustePontuacao, VotoDaRodada } from '@domain/sala/sala.model';
import { apurar, descreverApuracao, descreverDuvidas, ehConsenso } from '@domain/sala/votacao';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';
import { ValorCarta } from '@shared/ui/carta-poker/valor-carta';
import { Icone } from '@shared/ui/icone/icone';

/** Resumo, distribuição e cartas de uma votação. A pontuação final entra como conteúdo. */
@Component({
  selector: 'app-resultado-votacao',
  imports: [CartaPoker, Dialogo, Icone, ValorCarta],
  styleUrl: './resultado-votacao.css',
  templateUrl: './resultado-votacao.html',
})
export class ResultadoVotacao {
  /** Na sala, a lista de participantes já apresenta os votos individuais. */
  readonly detalhar = input(true);
  readonly votos = input.required<readonly VotoDaRodada[]>();

  readonly pontuacao = input.required<string>();
  readonly ajuste = input<AjustePontuacao>();
  protected readonly justificativaAberta = signal(false);
  protected readonly decisao = computed(() =>
    descreverAjuste(this.pontuacao(), this.apuracao().sugestao, this.ajuste())
  );

  private readonly apuracao = computed(() => apurar(this.votos().map(({ valor }) => valor)));
  protected readonly maisVotadas = computed(() => this.apuracao().maisVotadas);
  protected readonly resumo = computed(() => descreverApuracao(this.apuracao()));
  protected readonly duvidas = computed(() => descreverDuvidas(this.apuracao()));
  protected readonly consenso = computed(() => ehConsenso(this.apuracao()));

  protected readonly barras = computed(() => {
    const { distribuicao } = this.apuracao();
    const maior = Math.max(...distribuicao.map(({ votos }) => votos));
    return distribuicao.map(({ carta, votos }) => ({ carta, votos, largura: (votos / maior) * 100 }));
  });
}
