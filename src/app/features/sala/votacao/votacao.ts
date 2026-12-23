import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { cartaPorExtenso } from '@domain/sala/votacao';
import { Botao } from '@shared/ui/botao/botao';
import { Confirmacoes } from '@shared/ui/dialogo/confirmacoes';
import { ControlesModeracao } from '../moderacao/controles-moderacao';
import { ListaParticipantes } from '../participantes/lista-participantes';
import { EditarPontuacao } from '../resultado/editar-pontuacao';
import { PontuacaoFinal } from '../resultado/pontuacao-final';
import { ResultadoVotacao } from '../resultado/resultado-votacao';
import { ParticipanteNaSala, SalaStore } from '../sala-store';
import { Baralho } from './baralho';

/** Página da rodada em andamento. */
@Component({
  selector: 'app-votacao',
  imports: [
    Baralho,
    Botao,
    ControlesModeracao,
    EditarPontuacao,
    ListaParticipantes,
    PontuacaoFinal,
    ResultadoVotacao,
    RouterLink,
  ],
  templateUrl: './votacao.html',
})
export class Votacao {
  protected readonly store = inject(SalaStore);
  private readonly confirmacoes = inject(Confirmacoes);

  protected readonly votaram = computed(() => this.store.votantes().length - this.store.faltamVotar().length);

  protected readonly orientacao = computed(() => {
    if (this.store.eu()?.tipo !== 'participante') return 'Você acompanha como espectador';
    const voto = this.store.meuVoto();
    return voto ? `Seu voto: ${cartaPorExtenso(voto)}` : 'Escolha uma carta';
  });

  protected async remover({ id, nome }: ParticipanteNaSala): Promise<void> {
    const confirmou = await this.confirmacoes.pedir({
      titulo: `Remover ${nome}?`,
      mensagem: 'O voto desta pessoa deixa de contar. Ela pode voltar com o convite.',
      confirmar: 'Remover',
      perigo: true,
    });
    if (confirmou) await this.store.removerParticipante(id);
  }
}
