import { filter, map, Observable, startWith, Subject } from 'rxjs';
import { conferirEdicao, EdicaoPontuacao } from './pontuacao';
import { CORES } from './cores';
import { SalaEncerradaError, SalaNaoEncontradaError } from './sala-errors';
import type { ResultadoDaRodada, SalaRepository } from './sala-repository';
import { Identificacao, Participante, Rodada, Sala } from './sala.model';

interface Registro {
  sala: Sala;
  participantes: Participante[];
  votos: Map<number, Record<string, string>>;
  rodadas: Rodada[];
}

/** Repositório em memória para testes. Várias pessoas podem compartilhar a mesma instância. */
export class SalaRepositoryFake implements SalaRepository {
  private readonly salas = new Map<string, Registro>();
  private readonly mudou = new Subject<string>();
  /** Quando definido, a próxima escrita falha com este erro. */
  proximaFalha?: Error;

  observarSala(codigo: string): Observable<Sala> {
    return this.observar(codigo, ({ sala }) => ({ ...sala }));
  }

  observarParticipantes(codigo: string): Observable<Participante[]> {
    return this.observar(codigo, ({ participantes }) => participantes.map(participante => ({ ...participante })));
  }

  async lerMeuVoto(codigo: string, ciclo: number, uid: string): Promise<string | undefined> {
    return this.buscar(codigo).votos.get(ciclo)?.[uid];
  }

  observarVotos(codigo: string, ciclo: number): Observable<Record<string, string>> {
    return this.observar(codigo, ({ sala, votos }) => {
      if (sala.status !== 'revelada') throw new Error('As regras só liberam os votos depois da revelação');
      return { ...votos.get(ciclo) };
    });
  }

  observarRodadas(codigo: string): Observable<Rodada[]> {
    return this.observar(codigo, ({ rodadas }) => [...rodadas]);
  }

  async criar(codigo: string, descricao: string, dono: Identificacao): Promise<void> {
    this.falharSePedido();
    this.salas.set(codigo, {
      sala: { codigo, donoId: dono.id, descricao, status: 'votando', rodada: 1, ciclo: 1, pontuacaoFinal: '' },
      participantes: [],
      votos: new Map(),
      rodadas: [],
    });
    await this.entrar(codigo, dono);
  }

  async entrar(codigo: string, pessoa: Identificacao): Promise<void> {
    this.alterar(codigo, ({ sala, participantes, votos }) => {
      const existente = participantes.find(({ id }) => id === pessoa.id);
      if (existente) {
        Object.assign(existente, pessoa);
        if (pessoa.tipo === 'espectador') {
          existente.cicloVotado = 0;
          const votosDoCiclo = votos.get(sala.ciclo);
          if (sala.status === 'votando' && votosDoCiclo && pessoa.id in votosDoCiclo) {
            const { [pessoa.id]: _, ...outros } = votosDoCiclo;
            votos.set(sala.ciclo, outros);
          }
        }
      } else {
        participantes.push({ ...pessoa, cor: CORES[0], cicloVotado: 0, entrouEm: new Date() });
      }
    });
  }

  async removerParticipante(codigo: string, id: string): Promise<void> {
    this.alterar(codigo, registro => {
      registro.participantes = registro.participantes.filter(participante => participante.id !== id);
    });
  }

  async votar(codigo: string, ciclo: number, uid: string, valor: string | undefined): Promise<void> {
    this.alterar(codigo, ({ participantes, votos }) => {
      const { [uid]: _, ...outros } = votos.get(ciclo) ?? {};
      votos.set(ciclo, valor ? { ...outros, [uid]: valor } : outros);
      participantes.find(({ id }) => id === uid)!.cicloVotado = valor ? ciclo : 0;
    });
  }

  async revelar(codigo: string): Promise<void> {
    this.alterar(codigo, ({ sala }) => (sala.status = 'revelada'));
  }

  async votarDeNovo(codigo: string): Promise<void> {
    this.alterar(codigo, ({ sala }) =>
      Object.assign(sala, { status: 'votando', ciclo: sala.ciclo + 1, pontuacaoFinal: '', ajustePontuacao: undefined })
    );
  }

  async definirPontuacao(codigo: string, edicao: EdicaoPontuacao): Promise<void> {
    this.alterar(codigo, ({ sala }) => {
      conferirEdicao(sala, edicao.anterior);
      sala.pontuacaoFinal = edicao.pontuacaoFinal;
      sala.ajustePontuacao = edicao.ajustePontuacao;
    });
  }

  async iniciarRodada(codigo: string, descricao: string, resultado: ResultadoDaRodada): Promise<void> {
    this.alterar(codigo, ({ sala, rodadas }) => {
      rodadas.push(arquivar(sala, resultado));
      Object.assign(sala, {
        descricao,
        status: 'votando',
        rodada: sala.rodada + 1,
        ciclo: sala.ciclo + 1,
        pontuacaoFinal: '',
        ajustePontuacao: undefined,
      });
    });
  }

  async encerrar(codigo: string, resultado: ResultadoDaRodada | undefined): Promise<void> {
    this.alterar(codigo, ({ sala, rodadas }) => {
      if (resultado && sala.status === 'revelada') rodadas.push(arquivar(sala, resultado));
      sala.status = 'encerrada';
    });
  }

  private observar<T>(codigo: string, ler: (registro: Registro) => T): Observable<T> {
    return this.mudou.pipe(
      filter(alterado => alterado === codigo),
      startWith(codigo),
      map(() => ler(this.buscar(codigo)))
    );
  }

  private alterar(codigo: string, acao: (registro: Registro) => void): void {
    this.falharSePedido();
    const registro = this.buscar(codigo);
    if (registro.sala.status === 'encerrada') throw new SalaEncerradaError();
    acao(registro);
    this.mudou.next(codigo);
  }

  private falharSePedido(): void {
    const falha = this.proximaFalha;
    this.proximaFalha = undefined;
    if (falha) throw falha;
  }

  private buscar(codigo: string): Registro {
    const registro = this.salas.get(codigo);
    if (!registro) throw new SalaNaoEncontradaError();
    return registro;
  }
}

function arquivar(
  { rodada, descricao, pontuacaoFinal, ajustePontuacao }: Sala,
  { votos, sugestao }: ResultadoDaRodada
): Rodada {
  return {
    numero: rodada,
    descricao,
    pontuacaoFinal: pontuacaoFinal || sugestao,
    ajustePontuacao,
    votos,
    encerradaEm: new Date(),
  };
}
