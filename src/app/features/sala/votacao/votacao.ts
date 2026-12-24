import {
  afterRenderEffect,
  Component,
  computed,
  DOCUMENT,
  DestroyRef,
  signal,
  ElementRef,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Conexao } from '@core/pwa/conexao';
import { StatusSala } from '@domain/sala/sala.model';
import { cartaPorExtenso, descreverApuracao, descreverDuvidas } from '@domain/sala/votacao';
import { recuperarFoco } from '@shared/foco/recuperar-foco';
import { Botao } from '@shared/ui/botao/botao';
import { Dialogo } from '@shared/ui/dialogo/dialogo';
import { Confirmacoes } from '@shared/ui/dialogo/confirmacoes';
import { FalhaAoCarregar } from '@shared/ui/falha-ao-carregar/falha-ao-carregar';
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
    Dialogo,
    NgTemplateOutlet,
    Botao,
    ControlesModeracao,
    EditarPontuacao,
    FalhaAoCarregar,
    Icone,
    ListaParticipantes,
    PontuacaoFinal,
    ResultadoVotacao,
    RouterLink,
  ],
  templateUrl: './votacao.html',
  host: {
    class:
      'flex min-w-0 flex-1 gap-[clamp(1.5rem,4vw,5rem)] pb-[clamp(0.75rem,4dvh,3rem)] [@media(max-height:30rem)]:pb-2',
  },
})
export class Votacao {
  protected readonly store = inject(SalaStore);
  private readonly conexao = inject(Conexao);
  private readonly confirmacoes = inject(Confirmacoes);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  private readonly botaoPessoas = viewChild<ElementRef<HTMLButtonElement>>('botaoPessoas');
  protected readonly compacta = signal(false);
  protected readonly pessoasAbertas = signal(false);
  protected readonly votaram = computed(() => this.store.votantes().length - this.store.faltamVotar().length);
  protected readonly todosVotaram = computed(
    () => this.store.votantes().length > 0 && this.votaram() === this.store.votantes().length
  );
  protected readonly progresso = computed(() => {
    const total = this.store.votantes().length;
    if (!total) return 'Aguardando participantes para votar';
    return this.todosVotaram() ? 'Todos votaram' : `${this.votaram()} de ${total} votaram`;
  });
  /** Retirar e refazer um voto não repete o brilho da barra no mesmo ciclo. */
  protected readonly destaqueDaBarra = linkedSignal<number | undefined, 'aguardando' | 'destacar' | 'visto'>({
    source: computed(() => this.store.sala()?.ciclo),
    computation: (ciclo, anterior) => {
      const todos = this.todosVotaram();
      if (anterior?.source !== ciclo) return todos ? 'visto' : 'aguardando';
      if (anterior?.value !== 'aguardando') return 'visto';
      return todos ? 'destacar' : 'aguardando';
    },
  });

  protected readonly orientacao = computed(() => {
    if (this.store.eu()?.tipo !== 'participante') return 'Você acompanha como espectador';
    if (this.store.aguardandoPausa()) return 'Aguardando resposta do moderador';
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
      const resultado = this.store.apuracao();
      const duvidas = descreverDuvidas(resultado);
      return `Votos revelados. ${duvidas ? duvidas + '. ' : ''}${descreverApuracao(resultado)}`;
    }
    return '';
  });

  /** A edição da pontuação não muda a fase. Ao voltar do histórico não há transição. */
  protected readonly transicao = linkedSignal<StatusSala | undefined, 'revelar' | 'reiniciar' | undefined>({
    source: computed(() => this.store.sala()?.status),
    computation: (status, anterior) => {
      if (status === 'revelada' && anterior?.source === 'votando') return 'revelar';
      if (status === 'votando' && anterior?.source === 'revelada') return 'reiniciar';
      return undefined;
    },
  });

  constructor() {
    const document = inject(DOCUMENT);
    const consulta = document.defaultView!.matchMedia('(width < 60rem), (height < 32rem)');
    const ajustar = () => {
      this.compacta.set(consulta.matches);
      this.pessoasAbertas.set(false);
    };
    ajustar();
    consulta.addEventListener('change', ajustar);
    inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', ajustar));

    // Cada fase da rodada tem o próprio título. Ao mudar de fase, a carta ou o botão em foco sai da tela.
    let anterior: HTMLElement | undefined;
    afterRenderEffect(() => {
      const atual = this.titulo()?.nativeElement;
      if (anterior && atual) recuperarFoco(document, atual);
      anterior = atual;
    });
  }

  protected fecharPessoas(): void {
    this.pessoasAbertas.set(false);
    // A revelação remota pode ter substituído o botão que abriu a janela.
    this.botaoPessoas()?.nativeElement.focus({ preventScroll: true });
  }

  protected async remover({ id, nome, tipo }: ParticipanteNaSala): Promise<void> {
    const confirmou = await this.confirmacoes.pedir({
      titulo: `Remover ${nome}?`,
      mensagem: `${tipo === 'participante' ? 'O voto desta pessoa deixa de contar. ' : ''}Ela pode voltar com o convite.`,
      confirmar: 'Remover',
      perigo: true,
    });
    if (confirmou) await this.store.removerParticipante(id);
  }
}
