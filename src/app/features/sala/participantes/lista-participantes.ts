import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from '@angular/common';
import { ParticipanteNaSala } from '../sala-store';
import { SafeHtml } from '@angular/platform-browser';
import { Icones } from '@shared/ui/icone/icones';

@Component({
    selector: 'app-lista-participantes',
    imports: [NgClass],
    templateUrl: './lista-participantes.html',
    changeDetection: ChangeDetectionStrategy.Eager
})
export class ListaParticipantes {
  private iconesService = inject(Icones);

  readonly participantes = input<ParticipanteNaSala[]>([]);
  readonly permissaoRemover = input<boolean>(false);

  readonly removerJogador = output<string>();

  get iconeCoroa(): SafeHtml {
    return this.iconesService.iconeCoroa;
  }

  get iconeExcluir(): SafeHtml {
    return this.iconesService.iconeExcluir;
  }

  trackByJogadorId(index: number, jogador: ParticipanteNaSala): string {
    return jogador.id;
  }

  obterInicialNome(nome: string): string {
    return nome.charAt(0).toUpperCase();
  }

  ehDonoDaSala(jogador: ParticipanteNaSala): boolean {
    return jogador.dono;
  }

  obterClasseStatus(jogador: ParticipanteNaSala): string {
    return jogador.votou ? 'text-green-600' : 'text-gray-400';
  }

  podeRemoverJogador(jogador: ParticipanteNaSala): boolean {
    return this.permissaoRemover() && !jogador.dono;
  }

  obterStatusTexto(jogador: ParticipanteNaSala): string {
    return jogador.votou ? 'Votou' : 'Não votou';
  }

  obterTipoTexto(jogador: ParticipanteNaSala): string {
    return jogador.tipo === 'participante' ? '🎮 Jogador' : '👁️ Espectador';
  }

  aoRemoverJogador(jogadorId: string): void {
    this.removerJogador.emit(jogadorId);
  }
}
