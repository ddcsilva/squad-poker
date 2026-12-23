import { computed, inject, Resource, resource, Service, Signal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { mensagemDoErro } from '@core/erros/erro-amigavel';
import { Sessao } from '@core/sessao/sessao';
import { codigoSalaValido } from '@domain/sala/codigo-sala';
import { OperacaoInvalidaError, SalaNaoEncontradaError } from '@domain/sala/sala-errors';
import { ResultadoDaRodada, SalaRepository } from '@domain/sala/sala-repository';
import { Participante, VotoDaRodada } from '@domain/sala/sala.model';
import { apurar } from '@domain/sala/votacao';
import { Avisos } from '@shared/ui/avisos/avisos';
import { scan, throwError } from 'rxjs';

export interface ParticipanteNaSala extends Participante {
  dono: boolean;
  /** Já votou na votação atual. */
  votou: boolean;
  /** Carta escolhida. Só existe depois da revelação. */
  voto?: string;
}

/** `fora`: abriu o link sem ter entrado. `removido`: estava na sala e o moderador tirou. */
export type Situacao = 'carregando' | 'erro' | 'fora' | 'removido' | 'dentro';

type Acao = (codigo: string) => Promise<void>;

/** Estado de uma sala aberta. Cada página de sala tem o seu, que se desfaz ao sair dela. */
@Service({ autoProvided: false })
export class SalaStore {
  private readonly repositorio = inject(SalaRepository);
  private readonly sessao = inject(Sessao);
  private readonly avisos = inject(Avisos);

  private readonly origemDoCodigo = signal<Signal<string> | undefined>(undefined);
  private readonly saindo = signal(false);
  private readonly pendentes = signal(0);
  private ultimaAcao: Promise<void> = Promise.resolve();
  private ultimoVoto: Promise<void> = Promise.resolve();
  private versaoVoto = 0;

  private readonly uid = resource({ loader: () => this.sessao.identificar() });

  private readonly salaRemota = rxResource({
    params: () => (this.uid.hasValue() ? this.origemDoCodigo()?.() : undefined),
    stream: ({ params: codigo }) =>
      codigoSalaValido(codigo) ? this.repositorio.observarSala(codigo) : throwError(() => new SalaNaoEncontradaError()),
  });

  readonly sala = computed(() => valorDe(this.salaRemota));
  private readonly codigoAberto = computed(() => this.sala()?.codigo);

  /** Só muda quando a votação muda, para as outras alterações da sala não reabrirem os listeners. */
  private readonly votacao = computed(
    () => {
      const sala = this.sala();
      return sala && { codigo: sala.codigo, ciclo: sala.ciclo };
    },
    { equal: (a, b) => a?.codigo === b?.codigo && a?.ciclo === b?.ciclo }
  );

  private readonly presenca = rxResource({
    params: () => this.codigoAberto(),
    stream: ({ params: codigo }) => {
      const uid = this.uid.value();
      return this.repositorio.observarParticipantes(codigo).pipe(
        scan(({ jaEntrei }, lista) => ({ lista, jaEntrei: jaEntrei || lista.some(({ id }) => id === uid) }), {
          lista: [] as Participante[],
          jaEntrei: false,
        })
      );
    },
  });

  /**
   * Carta escolhida nesta aba, mostrada antes da resposta do servidor. O próprio voto não é acompanhado
   * no Firestore de propósito: ao ouvir um documento que ainda não existe, o cache guarda a ausência e,
   * com várias pessoas votando ao mesmo tempo, podia descartar o voto recém-gravado como antigo.
   */
  private readonly escolha = signal<{ ciclo: number; carta: string | undefined } | undefined>(undefined);
  private readonly jaVotei = computed(() => !!this.eu()?.votou);

  /** Depois de recarregar a página, a escolha está só no servidor. */
  private readonly votoGravado = resource({
    params: () => {
      const votacao = this.votacao();
      return this.jaVotei() && this.escolha()?.ciclo !== votacao?.ciclo ? votacao : undefined;
    },
    loader: ({ params: { codigo, ciclo } }) => this.repositorio.lerMeuVoto(codigo, ciclo, this.uid.value()!),
  });

  private readonly votosRevelados = rxResource({
    params: () => (this.sala()?.status === 'revelada' ? this.votacao() : undefined),
    stream: ({ params: { codigo, ciclo } }) => this.repositorio.observarVotos(codigo, ciclo),
  });

  private readonly rodadasRemotas = rxResource({
    params: () => this.codigoAberto(),
    stream: ({ params: codigo }) => this.repositorio.observarRodadas(codigo),
  });

  readonly participantes = computed<ParticipanteNaSala[]>(() => {
    const sala = this.sala();
    const votos = valorDe(this.votosRevelados);
    return (valorDe(this.presenca)?.lista ?? []).map(participante => {
      const votou = participante.tipo === 'participante' && participante.cicloVotado === sala?.ciclo;
      return {
        ...participante,
        dono: participante.id === sala?.donoId,
        votou,
        voto: votou ? votos?.[participante.id] : undefined,
      };
    });
  });

  readonly eu = computed(() => this.participantes().find(({ id }) => id === valorDe(this.uid)));
  readonly souDono = computed(() => !!this.sala() && this.sala()?.donoId === valorDe(this.uid));
  readonly meuVoto = computed(() => {
    const escolha = this.escolha();
    if (escolha && escolha.ciclo === this.votacao()?.ciclo) return escolha.carta;
    return this.jaVotei() ? valorDe(this.votoGravado) : undefined;
  });

  readonly votantes = computed(() => this.participantes().filter(({ tipo }) => tipo === 'participante'));
  readonly faltamVotar = computed(() => this.votantes().filter(({ votou }) => !votou));

  /** Vazia até a revelação. */
  readonly votosDaRodada = computed<VotoDaRodada[]>(() =>
    this.participantes().flatMap(({ id, nome, cor, voto }) =>
      voto ? [{ participanteId: id, nome, cor, valor: voto }] : []
    )
  );
  readonly apuracao = computed(() => apurar(this.votosDaRodada().map(({ valor }) => valor)));
  /** A escolhida pelo moderador ou, na falta dela, a sugerida pelos votos. */
  readonly pontuacao = computed(() => this.sala()?.pontuacaoFinal || this.apuracao().sugestao);
  readonly votosCarregados = computed(() => this.votosRevelados.hasValue());
  readonly erroVotos = computed(() => {
    const erro = this.votosRevelados.error();
    return erro ? mensagemDoErro(erro) : undefined;
  });

  readonly rodadas = computed(() => valorDe(this.rodadasRemotas) ?? []);
  readonly rodadasCarregadas = computed(() => this.rodadasRemotas.hasValue());
  readonly erroRodadas = computed(() => {
    const erro = this.rodadasRemotas.error();
    return erro ? mensagemDoErro(erro) : undefined;
  });

  /** Verdadeiro enquanto uma ação do moderador ou a saída está sendo gravada. */
  readonly ocupado = computed(() => this.pendentes() > 0);

  private readonly falha = computed(() => this.uid.error() ?? this.salaRemota.error() ?? this.presenca.error());
  readonly erro = computed(() => {
    const falha = this.falha();
    return falha && { mensagem: mensagemDoErro(falha), definitivo: falha instanceof SalaNaoEncontradaError };
  });

  readonly situacao = computed<Situacao>(() => {
    if (this.falha()) return 'erro';
    const sala = this.sala();
    const presenca = valorDe(this.presenca);
    if (!sala || !presenca) return 'carregando';
    if (this.eu() || this.saindo() || sala.status === 'encerrada') return 'dentro';
    return presenca.jaEntrei ? 'removido' : 'fora';
  });

  private readonly resultado = computed<ResultadoDaRodada | undefined>(() =>
    this.votosCarregados() ? { votos: this.votosDaRodada(), sugestao: this.apuracao().sugestao } : undefined
  );

  abrir(codigo: Signal<string>): void {
    this.origemDoCodigo.set(codigo);
  }

  tentarDeNovo(): void {
    for (const recurso of [this.uid, this.salaRemota, this.presenca]) {
      if (recurso.error()) recurso.reload();
    }
  }

  recarregarVotos(): void {
    if (this.votosRevelados.error()) this.votosRevelados.reload();
  }

  recarregarRodadas(): void {
    if (this.rodadasRemotas.error()) this.rodadasRemotas.reload();
  }

  /** Escolher a mesma carta de novo retira o voto. */
  votar(carta: string): Promise<void> {
    const votacao = this.votacao();
    const eu = this.eu();
    if (!votacao || eu?.tipo !== 'participante') return Promise.resolve();

    const valor = this.meuVoto() === carta ? undefined : carta;
    const versao = ++this.versaoVoto;
    this.escolha.set({ ciclo: votacao.ciclo, carta: valor });
    navigator.vibrate?.(valor ? 50 : 30);

    // Enfileira votos para que cliques rápidos não gravem fora de ordem nem revertam uma escolha mais nova.
    const envio = this.ultimoVoto.then(async () => {
      try {
        await this.repositorio.votar(votacao.codigo, votacao.ciclo, eu.id, valor);
      } catch (erro) {
        if (versao === this.versaoVoto) this.escolha.set(undefined);
        this.avisarErro(erro);
      }
    });
    this.ultimoVoto = envio;
    return envio;
  }

  revelar(): Promise<boolean> {
    return this.executar(codigo => this.repositorio.revelar(codigo));
  }

  votarDeNovo(): Promise<boolean> {
    return this.executar(codigo => this.repositorio.votarDeNovo(codigo));
  }

  /** Não ocupa os botões: quem digita a pontuação costuma clicar em "Nova rodada" em seguida. */
  definirPontuacao(pontuacao: string): Promise<boolean> {
    return this.avisarSeFalhar(this.enfileirar(codigo => this.repositorio.definirPontuacao(codigo, pontuacao)));
  }

  /** Guarda a rodada atual no histórico e começa outra. Falha com erro, para o formulário mostrar o motivo. */
  iniciarRodada(descricao: string): Promise<void> {
    return this.gravar(codigo => {
      const resultado = this.resultado();
      if (!resultado) throw new OperacaoInvalidaError('Os votos ainda estão carregando. Tente de novo.');
      return this.repositorio.iniciarRodada(codigo, descricao, resultado);
    });
  }

  encerrar(): Promise<boolean> {
    return this.executar(codigo => {
      const resultado = this.resultado();
      if (this.sala()?.status === 'revelada' && !resultado) {
        throw new OperacaoInvalidaError('Os votos ainda estão carregando. Tente de novo.');
      }
      return this.repositorio.encerrar(codigo, resultado);
    });
  }

  removerParticipante(id: string): Promise<boolean> {
    return this.executar(codigo => this.repositorio.removerParticipante(codigo, id));
  }

  /** O criador encerra a sala ao sair. Uma sala já encerrada fica como está. */
  async sair(): Promise<boolean> {
    const eu = this.eu();
    if (!eu || this.sala()?.status === 'encerrada') return true;

    this.saindo.set(true);
    const saiu = await (this.souDono() ? this.encerrar() : this.removerParticipante(eu.id));
    this.saindo.set(saiu);
    return saiu;
  }

  private executar(acao: Acao): Promise<boolean> {
    return this.avisarSeFalhar(this.gravar(acao));
  }

  private async gravar(acao: Acao): Promise<void> {
    this.pendentes.update(total => total + 1);
    try {
      await this.enfileirar(acao);
    } finally {
      this.pendentes.update(total => total - 1);
    }
  }

  /** Cada ação espera a anterior terminar, para nenhuma se perder nem valer fora de ordem. */
  private enfileirar(acao: Acao): Promise<void> {
    const vez = this.ultimaAcao.then(() => {
      const codigo = this.codigoAberto();
      if (!codigo) throw new SalaNaoEncontradaError();
      return acao(codigo);
    });
    this.ultimaAcao = vez.catch(() => undefined);
    return vez;
  }

  private async avisarSeFalhar(gravacao: Promise<void>): Promise<boolean> {
    try {
      await gravacao;
      return true;
    } catch (erro) {
      this.avisarErro(erro);
      return false;
    }
  }

  private avisarErro(erro: unknown): void {
    console.error(erro);
    this.avisos.mostrar(mensagemDoErro(erro), { tipo: 'erro' });
  }
}

/** Ler `value()` de um recurso que falhou lança o erro; aqui ele vira undefined. */
function valorDe<T>(recurso: Resource<T>): T | undefined {
  return recurso.hasValue() ? recurso.value() : undefined;
}
