import {
  afterRenderEffect,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Conexao } from '@core/pwa/conexao';
import { StatusSala } from '@domain/sala/sala.model';
import { cartaPorExtenso, descreverApuracao, ehConsenso } from '@domain/sala/votacao';
import { recuperarFoco } from '@shared/foco/recuperar-foco';
import { Botao } from '@shared/ui/botao/botao';
import { Confirmacoes } from '@shared/ui/dialogo/confirmacoes';
import { Icone } from '@shared/ui/icone/icone';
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
    Icone,
    ListaParticipantes,
    PontuacaoFinal,
    ResultadoVotacao,
    RouterLink,
  ],
  templateUrl: './votacao.html',
})
export class Votacao {
  protected readonly store = inject(SalaStore);
  private readonly conexao = inject(Conexao);
  private readonly confirmacoes = inject(Confirmacoes);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  protected readonly votaram = computed(() => this.store.votantes().length - this.store.faltamVotar().length);
  protected readonly todosVotaram = computed(
    () => this.store.votantes().length > 0 && this.votaram() === this.store.votantes().length
  );
  protected readonly progresso = computed(() => {
    const total = this.store.votantes().length;
    if (!total) return 'Aguardando participantes para votar';
    return this.todosVotaram() ? 'Todos votaram' : `${this.votaram()} de ${total} votaram`;
  });
  protected readonly consenso = computed(() => ehConsenso(this.store.apuracao()));

  protected readonly orientacao = computed(() => {
    if (this.store.eu()?.tipo !== 'participante') return 'Você acompanha como espectador';
    const voto = this.store.meuVoto();
    if (!voto) return 'Escolha uma carta';
    const envio = this.conexao.online() ? '' : '. Será enviado quando a internet voltar. Não feche a página.';
    return `Seu voto: ${cartaPorExtenso(voto)}${envio}`;
  });

  /** Lido em voz alta pelos leitores de tela a cada mudança. */
  protected readonly anuncio = computed(() => {
    const sala = this.store.sala();
    if (sala?.status === 'votando') return `Rodada ${sala.rodada}: ${this.progresso()}.`;
    if (sala?.status === 'revelada' && this.store.votosCarregados()) {
      return `Votos revelados. ${descreverApuracao(this.store.apuracao())}`;
    }
    return '';
  });

  /** As cartas só viram para quem acompanhou a votação. Quem volta do histórico já as encontra abertas. */
  protected readonly revelando = linkedSignal<StatusSala | undefined, boolean>({
    source: () => this.store.sala()?.status,
    computation: (status, anterior) => status === 'revelada' && anterior?.source === 'votando',
  });

  constructor() {
    // Cada fase da rodada tem o próprio título. Ao mudar de fase, a carta ou o botão em foco sai da tela.
    const document = inject(DOCUMENT);
    let anterior: HTMLElement | undefined;
    afterRenderEffect(() => {
      const atual = this.titulo()?.nativeElement;
      if (anterior && atual) recuperarFoco(document, atual);
      anterior = atual;
    });
  }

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
