import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from '@angular/common';
import { CartaoPokerComponent } from '../../../../shared/components/cartao-poker/cartao-poker.component';

@Component({
    selector: 'app-cartao-votacao',
    imports: [NgClass, CartaoPokerComponent],
    templateUrl: './cartao-votacao.component.html',
    changeDetection: ChangeDetectionStrategy.Eager
})
export class CartaoVotacaoComponent {
  readonly cartasDisponiveis = input<string[]>([]);
  readonly valorSelecionado = input<string | null>(null);
  readonly tipoUsuario = input<'participante' | 'espectador'>('participante');
  readonly votacaoEncerrada = input<boolean>(false);
  readonly participantesQueVotaram = input<number>(0);
  readonly totalParticipantes = input<number>(0);

  readonly selecionarCarta = output<string>();

  trackByCarta(index: number, carta: string): string {
    return carta;
  }

  aoSelecionarCarta(valor: string): void {
    if (this.ehVotacaoAtiva() && this.ehParticipante()) {
      this.selecionarCarta.emit(valor);
    }
  }

  ehParticipante(): boolean {
    return this.tipoUsuario() === 'participante';
  }

  ehVotacaoAtiva(): boolean {
    return !this.votacaoEncerrada();
  }

  calcularPorcentagemVotacao(): number {
    const totalParticipantes = this.totalParticipantes();
    if (totalParticipantes === 0) return 0;
    return (this.participantesQueVotaram() / totalParticipantes) * 100;
  }

  obterClasseBarraProgresso(): string {
    const porcentagem = this.calcularPorcentagemVotacao();

    if (porcentagem === 100) return 'bg-green-500';
    if (porcentagem >= 75) return 'bg-green-400';
    if (porcentagem >= 50) return 'bg-poker-blue';
    if (porcentagem >= 25) return 'bg-yellow-400';
    return 'bg-yellow-300';
  }

  obterStatusTextoVotacao(): string {
    const porcentagem = this.calcularPorcentagemVotacao();
    const faltam = this.totalParticipantes() - this.participantesQueVotaram();

    if (porcentagem === 100) return 'Todos votaram! Pronto para revelar.';
    if (porcentagem >= 75) return `Apenas ${faltam} participante${faltam !== 1 ? 's' : ''} ainda não votou.`;
    if (porcentagem >= 50) return 'Metade dos participantes já votou.';
    if (porcentagem > 0) return 'Votação em andamento...';
    return 'Aguardando votos dos participantes.';
  }
}
