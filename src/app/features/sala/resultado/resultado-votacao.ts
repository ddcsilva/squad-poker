import { Component, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from '@angular/common';
import { Apuracao } from '@domain/sala/votacao';
import { ParticipanteNaSala } from '../sala-store';
import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';

@Component({
    selector: 'app-resultado-votacao',
    imports: [NgClass],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './resultado-votacao.html'
})
export class ResultadoVotacao {
  private iconesService = inject(Icones);

  readonly participantes = input<ParticipanteNaSala[]>([]);
  readonly ehModerador = input<boolean>(false);
  readonly pontuacaoFinal = input<string>('');
  readonly apuracao = input.required<Apuracao>();

  readonly temEmpate = computed(() => this.apuracao().maisVotadas.length > 1);
  readonly valoresEmpatados = computed(() => this.apuracao().maisVotadas);
  readonly valorMaisVotado = computed(() => this.apuracao().maisVotadas[0] ?? '-');
  readonly totalVotosValidos = computed(() => this.apuracao().total);
  readonly contagemMaisVotado = computed(
    () => this.apuracao().distribuicao.find(({ carta }) => carta === this.valorMaisVotado())?.votos ?? 0
  );

  readonly pontuacaoFinalMudou = output<string>();

  get iconeCoroa(): SafeHtml {
    return this.iconesService.iconeCoroa;
  }

  trackById(index: number, jogador: ParticipanteNaSala): string {
    return jogador.id;
  }

  obterInicialNome(nome: string): string {
    return nome.charAt(0).toUpperCase();
  }

  obterClasseContainerResultado(): string {
    if (this.temEmpate()) {
      return 'bg-yellow-50 border-yellow-100';
    }
    return 'bg-green-50 border-green-100';
  }

  obterClasseCartaVotada(jogador: ParticipanteNaSala): object {
    if (!jogador.voto) return {};

    return {
      'bg-yellow-50': this.temEmpate() && this.valoresEmpatados().includes(jogador.voto),
      'border-yellow-500': this.temEmpate() && this.valoresEmpatados().includes(jogador.voto),
      'bg-green-50': !this.temEmpate() && jogador.voto === this.valorMaisVotado(),
      'border-green-500': !this.temEmpate() && jogador.voto === this.valorMaisVotado(),
    };
  }

  calcularPorcentagemMaisVotado(): string {
    const totalVotosValidos = this.totalVotosValidos();
    if (totalVotosValidos === 0) return '0';
    const percentual = (this.contagemMaisVotado() / totalVotosValidos) * 100;
    return percentual.toFixed(0);
  }

  aoPontuacaoFinalMudada(event: Event): void {
    this.pontuacaoFinalMudou.emit((event.target as HTMLInputElement).value);
  }
}
