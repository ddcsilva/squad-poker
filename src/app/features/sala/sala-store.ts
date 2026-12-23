import { computed, effect, inject, linkedSignal, Resource, resource, Service, Signal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { mensagemDoErro } from '@core/erros/erro-amigavel';
import { Sessao } from '@core/sessao/sessao';
import { DecisaoPausa, DuracaoPausa } from '@domain/sala/pausa';
import { prepararEdicao } from '@domain/sala/pontuacao';
import { codigoSalaValido } from '@domain/sala/codigo-sala';
import { OperacaoInvalidaError, SalaNaoEncontradaError } from '@domain/sala/sala-errors';
import { ResultadoDaRodada, SalaRepository } from '@domain/sala/sala-repository';
import { Participante, Sala, VotoDaRodada } from '@domain/sala/sala.model';
import { apurar } from '@domain/sala/votacao';
import { Avisos } from '@shared/ui/avisos/avisos';
import { scan, throwError } from 'rxjs';
import { acompanharPausa } from './pausa-rodada';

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
type Votacao = Pick<Sala, 'codigo' | 'ciclo'>;

interface Escolha {
  carta: string | undefined;
  envio: Promise<void>;
}

/** Estado de uma sala aberta. Cada página de sala tem o seu, que se desfaz ao sair dela. */
@Service({ autoProvided: false })
export class SalaStore {
  private readonly repositorio = inject(SalaRepository);
  private readonly sessao = inject(Sessao);
  private readonly avisos = inject(Avisos);

  private readonly origemDoCodigo = signal<Signal<string> | undefined>(undefined);
  private readonly pendentes = signal(0);
  private ultimaAcao: Promise<void> = Promise.resolve();
  private canal?: BroadcastChannel;

  private readonly uid = resource({ loader: () => this.sessao.identificar() });

  private readonly salaRemota = rxResource({
    params: () => (this.uid.hasValue() ? this.origemDoCodigo()?.() : undefined),
    stream: ({ params: codigo }) =>
      codigoSalaValido(codigo) ? this.repositorio.observarSala(codigo) : throwError(() => new SalaNaoEncontradaError()),
  });

  readonly sala = computed(() => valorDe(this.salaRemota));
  private readonly codigoAberto = computed(() => this.sala()?.codigo);
  private readonly saindo = linkedSignal({ source: this.codigoAberto, computation: () => false });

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
        scan(
          ({ jaEntrei }, lista) => {
            const indice = lista.findIndex(({ id }) => id === uid);
            return { lista, indice, jaEntrei: jaEntrei || indice >= 0 };
          },
          { lista: [] as Participante[], indice: -1, jaEntrei: false }
        )
      );
    },
  });

  /** Quem abriu um convite ainda vai preencher o nome. Na sala encerrada, o convite dá acesso ao histórico. */
  private readonly podeAcompanhar = computed(
    () => this.sala()?.status === 'encerrada' || (valorDe(this.presenca)?.indice ?? -1) >= 0
  );

  private readonly votacaoAtiva = computed(() =>
    this.sala()?.status === 'votando' && this.eu()?.tipo === 'participante' ? this.votacao() : undefined
  );

  private readonly cafe = acompanharPausa(
    computed(
      () => {
        const votacao = this.votacao();
        if (!votacao || !this.podeAcompanhar() || this.sala()?.status !== 'votando') return undefined;
        return { ...votacao, uid: this.uid.value()! };
      },
      { equal: (a, b) => a?.codigo === b?.codigo && a?.ciclo === b?.ciclo && a?.uid === b?.uid }
    )
  );
  readonly pausa = this.cafe.pausa;
  readonly aguardandoPausa = this.cafe.aguardando;
  readonly baralhoBloqueado = computed(() => this.ocupado() || this.cafe.bloqueado());

  /**
   * Carta escolhida nesta aba, mostrada antes da resposta do servidor. O próprio voto não é acompanhado
   * no Firestore de propósito: ao ouvir um documento que ainda não existe, o cache guarda a ausência e,
   * com várias pessoas votando ao mesmo tempo, podia descartar o voto recém-gravado como antigo.
   */
  private readonly escolha = linkedSignal<Votacao | undefined, Escolha | undefined>({
    source: this.votacaoAtiva,
    computation: () => undefined,
  });

  /** Depois de recarregar a página, a escolha está só no servidor. */
  private readonly votoGravado = resource({
    params: () => (!this.escolha() && this.eu()?.votou ? this.votacaoAtiva() : undefined),
    loader: ({ params: { codigo, ciclo } }) => this.repositorio.lerMeuVoto(codigo, ciclo, this.uid.value()!),
  });

  private readonly votosRevelados = rxResource({
    params: () => (this.podeAcompanhar() && this.sala()?.status === 'revelada' ? this.votacao() : undefined),
    stream: ({ params: { codigo, ciclo } }) => this.repositorio.observarVotos(codigo, ciclo),
  });

  private readonly rodadasRemotas = rxResource({
    params: () => (this.podeAcompanhar() ? this.codigoAberto() : undefined),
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

  readonly eu = computed(() => {
    const indice = valorDe(this.presenca)?.indice ?? -1;
    return indice < 0 ? undefined : this.participantes()[indice];
  });
  readonly souDono = computed(() => !!this.sala() && this.sala()?.donoId === valorDe(this.uid));
  readonly meuVoto = computed(() => {
    if (this.sala()?.status === 'revelada') return this.eu()?.voto;
    const escolha = this.escolha();
    return escolha ? escolha.carta : valorDe(this.votoGravado);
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

  readonly rodadas = computed(() => valorDe(this.rodadasRemotas)?.concluidas ?? []);
  readonly aRefinar = computed(() => valorDe(this.rodadasRemotas)?.aRefinar ?? []);
  readonly rodadasCarregadas = computed(() => this.rodadasRemotas.hasValue());
  readonly erroRodadas = computed(() => {
    const erro = this.rodadasRemotas.error();
    return erro ? mensagemDoErro(erro) : undefined;
  });

  /** Verdadeiro enquanto uma ação do moderador ou a saída está sendo gravada. */
  readonly ocupado = computed(() => this.pendentes() > 0);

  private readonly falha = computed(
    () =>
      this.uid.error() ??
      this.salaRemota.error() ??
      this.presenca.error() ??
      this.votoGravado.error() ??
      this.cafe.erro()
  );
  readonly erro = computed(() => {
    const falha = this.falha();
    return falha && { mensagem: mensagemDoErro(falha), definitivo: falha instanceof SalaNaoEncontradaError };
  });

  readonly situacao = computed<Situacao>(() => {
    if (this.falha()) return 'erro';
    const sala = this.sala();
    const presenca = valorDe(this.presenca);
    if (!sala || !presenca) return 'carregando';
    if (this.podeAcompanhar() || this.saindo()) return 'dentro';
    return presenca.jaEntrei ? 'removido' : 'fora';
  });

  private readonly resultado = computed<ResultadoDaRodada | undefined>(() =>
    this.votosCarregados() ? { votos: this.votosDaRodada(), sugestao: this.apuracao().sugestao } : undefined
  );

  constructor() {
    if (!window.BroadcastChannel) return;
    // Trocar a carta mantém cicloVotado. Só a outra aba da mesma pessoa precisa reler o voto.
    effect(onCleanup => {
      const votacao = this.votacaoAtiva();
      if (!votacao) return;
      const nome = `squad-poker:voto:${votacao.codigo}:${votacao.ciclo}:${this.uid.value()}`;
      const canal = new BroadcastChannel(nome);
      this.canal = canal;
      canal.onmessage = async () => {
        const escolha = this.escolha();
        if (!escolha) {
          this.votoGravado.reload();
          return;
        }
        await escolha.envio;
        if (this.escolha() === escolha) this.escolha.set(undefined);
      };
      onCleanup(() => {
        canal.close();
        this.canal = undefined;
      });
    });
  }

  abrir(codigo: Signal<string>): void {
    this.origemDoCodigo.set(codigo);
  }

  tentarDeNovo(): void {
    this.cafe.recarregar();
    for (const recurso of [this.uid, this.salaRemota, this.presenca, this.votoGravado]) {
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
    const votacao = this.votacaoAtiva();
    const eu = this.eu();
    if (!votacao || !eu || this.baralhoBloqueado()) return Promise.resolve();
    if (carta === '☕') return this.pedirPausa(votacao, eu.id);

    const valor = this.meuVoto() === carta ? undefined : carta;
    // Enfileira votos para que cliques rápidos não gravem fora de ordem nem revertam uma escolha mais nova.
    const anterior = this.escolha()?.envio ?? Promise.resolve();
    const envio = anterior.then(async () => {
      try {
        if (this.votacaoAtiva() !== votacao) return;
        await this.repositorio.votar(votacao.codigo, votacao.ciclo, eu.id, valor);
        if (this.votacaoAtiva() === votacao) this.canal?.postMessage('atualizar');
      } catch (erro) {
        if (this.escolha()?.envio === envio) this.escolha.set(undefined);
        this.avisarErro(erro);
      }
    });
    this.escolha.set({ carta: valor, envio });
    navigator.vibrate?.(valor ? 50 : 30);
    return envio;
  }

  private async pedirPausa(votacao: Votacao, uid: string): Promise<void> {
    if (!navigator.onLine) {
      this.avisos.mostrar('Conecte-se à internet para pedir uma pausa.');
      return;
    }
    if (this.cafe.carregando()) {
      this.avisos.mostrar('Aguarde a sincronização da sala e tente de novo.');
      return;
    }
    const tentativa = this.cafe.tentativa();
    const escolha = this.escolha();
    await this.executar(async codigo => {
      if (escolha) {
        await aguardarEnvio(escolha.envio);
        if (this.escolha() !== escolha) throw new OperacaoInvalidaError('Confira seu voto antes de pedir a pausa.');
      }
      if (this.votacaoAtiva() !== votacao) throw new OperacaoInvalidaError('A votação mudou. Confira a sala.');
      await this.repositorio.pedirPausa(codigo, votacao.ciclo, uid, tentativa);
    });
  }

  decidirPausa(tentativa: number, minutos: 0 | DuracaoPausa): Promise<void> {
    return this.responderPausa(tentativa, minutos);
  }

  encerrarPausa(tentativa: number): Promise<void> {
    return this.responderPausa(tentativa, 'encerrar');
  }

  private async responderPausa(tentativa: number, decisao: DecisaoPausa): Promise<void> {
    const votacao = this.votacao();
    const pausa = this.pausa();
    const estado = decisao === 'encerrar' ? 'ativa' : 'pendente';
    if (!votacao || !this.souDono() || pausa?.estado !== estado || pausa.tentativa !== tentativa) {
      throw new OperacaoInvalidaError('Confira a pausa atual.');
    }
    await this.gravar(codigo => this.repositorio.responderPausa(codigo, votacao.ciclo, tentativa, decisao));
  }

  revelar(): Promise<boolean> {
    if (this.pausa()) return Promise.resolve(false);
    const escolha = this.escolha();
    return this.executar(async codigo => {
      // A segunda carta pode estar na fila da aba e ainda não ter chegado ao Firestore.
      if (escolha && navigator.onLine) {
        await aguardarEnvio(escolha.envio);
        if (this.escolha() !== escolha) throw new OperacaoInvalidaError('Confira seu voto antes de revelar.');
      }
      await this.repositorio.revelar(codigo);
    });
  }

  votarDeNovo(): Promise<boolean> {
    return this.executar(codigo => this.repositorio.votarDeNovo(codigo));
  }

  async definirPontuacao(valor: string, justificativa = '', anterior = this.sala()): Promise<void> {
    if (!anterior || !this.souDono() || !this.votosCarregados())
      throw new OperacaoInvalidaError('Confira a rodada atual.');
    const edicao = prepararEdicao(anterior, this.apuracao().sugestao, valor, justificativa);
    await this.gravar(codigo => this.repositorio.definirPontuacao(codigo, edicao));
  }

  readonly podeRefinar = computed(
    () =>
      this.souDono() &&
      this.sala()?.status === 'revelada' &&
      this.votosCarregados() &&
      this.votosDaRodada().some(voto => voto.valor === '?')
  );

  iniciarRodada(descricao: string, refinar = false, ciclo = this.sala()?.ciclo): Promise<void> {
    return this.gravar(codigo => {
      const resultado = this.resultado();
      if (!resultado) throw new OperacaoInvalidaError('Os votos ainda estão carregando. Tente de novo.');
      if (!ciclo || ciclo !== this.sala()?.ciclo || !this.souDono())
        throw new OperacaoInvalidaError('Confira a rodada atual.');
      if (refinar) {
        const duvida = resultado.votos.find(voto => voto.valor === '?');
        if (!duvida || !this.podeRefinar()) throw new OperacaoInvalidaError('Confira as dúvidas da rodada.');
        return this.repositorio.iniciarRodada(codigo, descricao, {
          tipo: 'refinar',
          ciclo,
          participanteComDuvida: duvida.participanteId,
        });
      }
      return this.repositorio.iniciarRodada(codigo, descricao, { tipo: 'concluir', ciclo, resultado });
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
    if (!saiu) this.saindo.set(false);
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
    const votacao = this.votacao();
    const vez = this.ultimaAcao.then(() => {
      if (!votacao) throw new SalaNaoEncontradaError();
      if (this.votacao() !== votacao) {
        throw new OperacaoInvalidaError('A votação mudou. Confira a sala e tente de novo.');
      }
      return acao(votacao.codigo);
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

/** Uma conexão interrompida deixa a escrita pendente até a reconexão. A interface precisa liberar os controles. */
function aguardarEnvio(envio: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<void>((_, rejeitar) => {
    timer = setTimeout(() => {
      rejeitar(new OperacaoInvalidaError('Seu voto ainda não foi enviado. Tente de novo.'));
    }, 5000);
  });
  return Promise.race([envio, limite]).finally(() => clearTimeout(timer));
}

/** Ler `value()` de um recurso que falhou lança o erro; aqui ele vira undefined. */
function valorDe<T>(recurso: Resource<T>): T | undefined {
  return recurso.hasValue() ? recurso.value() : undefined;
}
