import { inject, Service } from '@angular/core';
import { ErroAmigavel } from '@core/erros/erro-amigavel';
import { FIRESTORE } from '@core/firebase/firebase';
import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteField,
  doc,
  DocumentReference,
  DocumentSnapshot,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  onSnapshot,
  Query,
  QuerySnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  Transaction,
  waitForPendingWrites,
  writeBatch,
} from 'firebase/firestore';
import { combineLatest, filter, map, Observable } from 'rxjs';
import { DecisaoPausa, decidirPausa, RegistroPausa, tipoDePedido } from './pausa';
import { conferirEdicao, EdicaoPontuacao } from './pontuacao';
import { escolherCor } from './cores';
import { OperacaoInvalidaError, SalaEncerradaError, SalaNaoEncontradaError } from './sala-errors';
import type { DestinoDaRodada, Historico, ResultadoDaRodada, SalaRepository } from './sala-repository';
import { Identificacao, Participante, Rodada, Sala, VotoDaRodada } from './sala.model';

const LIMITE_ESPERA_VOTO_MS = 5000;

/**
 * Cada pessoa grava só os próprios documentos, então votos simultâneos não se sobrescrevem.
 * O voto aparece na hora e é enviado quando houver conexão. As outras escritas são transações,
 * que falham sem conexão em vez de esperar por ela.
 *
 * O acesso é controlado por firestore.rules:
 *
 *   salas/{codigo}
 *     participantes/{uid}
 *     votacoes/{ciclo}/votos/{uid}
 *     votacoes/{ciclo}/pausas/atual
 *       comprovantes/{uid}
 *     rodadas/{numero}
 *     refinamentos/{numero}
 */
@Service()
export class FirestoreSalaRepository implements SalaRepository {
  private readonly firestore = inject(FIRESTORE);

  observarSala(codigo: string): Observable<Sala> {
    return observar(this.refSala(codigo)).pipe(map(lerSala));
  }

  observarParticipantes(codigo: string): Observable<Participante[]> {
    return observar(collection(this.refSala(codigo), 'participantes')).pipe(
      map(({ docs }) => docs.map(lerParticipante).sort((a, b) => +a.entrouEm - +b.entrouEm))
    );
  }

  lerMeuVoto(codigo: string, ciclo: number, uid: string): Promise<string | undefined> {
    return traduzirErros(async () => (await getDoc(this.refVoto(codigo, ciclo, uid))).data()?.['valor']);
  }

  observarVotos(codigo: string, ciclo: number): Observable<Record<string, string>> {
    return observar(collection(this.refSala(codigo), 'votacoes', `${ciclo}`, 'votos')).pipe(
      map(({ docs }) => Object.fromEntries(docs.map(voto => [voto.id, voto.data()['valor']])))
    );
  }

  observarRodadas(codigo: string): Observable<Historico> {
    const sala = this.refSala(codigo);
    return combineLatest({
      concluidas: observar(collection(sala, 'rodadas')).pipe(
        map(({ docs }) => docs.map(lerRodada).sort((a, b) => a.numero - b.numero))
      ),
      aRefinar: observar(collection(sala, 'refinamentos')).pipe(
        map(({ docs }) => docs.sort((a, b) => Number(b.id) - Number(a.id)).map(item => item.get('descricao') as string))
      ),
    });
  }

  observarPausa(codigo: string, ciclo: number): Observable<RegistroPausa | undefined> {
    return observar(this.refPausa(codigo, ciclo)).pipe(
      filter(documento => !documento.metadata.hasPendingWrites),
      map(lerPausa)
    );
  }

  observarComprovante(codigo: string, ciclo: number, uid: string): Observable<number | undefined> {
    return observar(doc(this.refPausa(codigo, ciclo), 'comprovantes', uid)).pipe(map(doc => doc.get('tentativa')));
  }

  /** Estima a hora do servidor pela metade da ida e volta da escrita.
   * O documento é privado e reutilizado. A contagem em si não acessa o banco. */
  horaServidor(uid: string): Promise<number> {
    return comServidor(async () => {
      const ref = doc(this.firestore, 'relogios', uid);
      const antes = performance.now();
      await runTransaction(this.firestore, async tx => {
        tx.set(ref, { agora: serverTimestamp() });
      });
      const meio = (antes + performance.now()) / 2;
      const hora = (await getDocFromServer(ref)).get('agora') as Timestamp;
      return hora.toMillis() + (performance.now() - meio);
    });
  }

  pedirPausa(codigo: string, ciclo: number, uid: string, tentativa: number): Promise<void> {
    const ref = this.refPausa(codigo, ciclo);
    const comprovante = doc(ref, 'comprovantes', uid);
    const enviar = (pendente?: RegistroPausa) =>
      runTransaction(this.firestore, async tx => {
        // Ao aderir, a regra valida a tentativa no mesmo lote do incremento. Não vincular
        // essa segunda tentativa à versão do total permite adesões simultâneas.
        const [atual, meu] = await Promise.all([pendente ?? tx.get(ref).then(lerPausa), tx.get(comprovante)]);
        const pedido = tipoDePedido(atual, tentativa, meu.get('tentativa'));
        if (pedido === 'duplicado') return;
        if (pedido === 'abrir') {
          tx.set(ref, {
            tentativa,
            estado: 'pendente',
            inicio: serverTimestamp(),
            minutos: 0,
            total: 1,
          });
        } else {
          tx.update(ref, { total: increment(1) });
        }
        tx.set(comprovante, { tentativa });
      });
    return comServidor(async () => {
      try {
        await enviar();
      } catch (erro) {
        // Dois primeiros pedidos podem ler a mesma ausência. O Firestore pode validar o
        // comprovante contra o contador já criado antes de detectar o conflito de versão.
        if (!(erro instanceof FirebaseError) || erro.code !== 'permission-denied') throw erro;
        const agora = lerPausa(await getDocFromServer(ref));
        if (agora?.tentativa !== tentativa || agora.estado !== 'pendente') throw erro;
        await enviar(agora);
      }
    });
  }

  responderPausa(codigo: string, ciclo: number, tentativa: number, decisao: DecisaoPausa): Promise<void> {
    const ref = this.refPausa(codigo, ciclo);
    return comServidor(() =>
      runTransaction(this.firestore, async tx => {
        const mudanca = decidirPausa(lerPausa(await tx.get(ref)), tentativa, decisao);
        if (mudanca.estado === 'ativa') tx.update(ref, { ...mudanca, inicio: serverTimestamp() });
        else if (mudanca.estado === 'encerrada') tx.update(ref, { ...mudanca, encerradaEm: serverTimestamp() });
        else tx.update(ref, mudanca);
      })
    );
  }

  criar(codigo: string, descricao: string, dono: Identificacao): Promise<void> {
    return comServidor(() =>
      runTransaction(this.firestore, async transacao => {
        transacao.set(this.refSala(codigo), {
          donoId: dono.id,
          descricao,
          status: 'votando',
          rodada: 1,
          ciclo: 1,
          pontuacaoFinal: '',
          criadaEm: serverTimestamp(),
        });
        transacao.set(this.refParticipante(codigo, dono.id), novoParticipante(dono, []));
      })
    );
  }

  entrar(codigo: string, pessoa: Identificacao): Promise<void> {
    return comServidor(async () => {
      const presentes = await getDocs(collection(this.refSala(codigo), 'participantes'));
      const cores = presentes.docs.map(participante => participante.data()['cor']);
      const ref = this.refParticipante(codigo, pessoa.id);

      await this.alterar(codigo, async (transacao, _ref, sala) => {
        const { id: _, ...dados } = pessoa;
        if ((await transacao.get(ref)).exists()) {
          if (pessoa.tipo === 'espectador') {
            transacao.update(ref, { ...dados, cicloVotado: 0 });
            if (sala.status === 'votando') transacao.delete(this.refVoto(codigo, sala.ciclo, pessoa.id));
          } else {
            transacao.update(ref, dados);
          }
        } else {
          transacao.set(ref, novoParticipante(pessoa, cores));
        }
      });
    });
  }

  removerParticipante(codigo: string, id: string): Promise<void> {
    return comServidor(() =>
      this.alterar(codigo, async transacao => {
        transacao.delete(this.refParticipante(codigo, id));
      })
    );
  }

  votar(codigo: string, ciclo: number, uid: string, valor: string | undefined): Promise<void> {
    return traduzirErros(() => {
      const lote = writeBatch(this.firestore);
      const voto = this.refVoto(codigo, ciclo, uid);
      if (valor) lote.set(voto, { valor });
      else lote.delete(voto);
      lote.update(this.refParticipante(codigo, uid), { cicloVotado: valor ? ciclo : 0 });
      return lote.commit();
    });
  }

  revelar(codigo: string): Promise<void> {
    return this.moderar(codigo, 'votando', (transacao, ref) => {
      transacao.update(ref, { status: 'revelada' });
    });
  }

  votarDeNovo(codigo: string): Promise<void> {
    return this.moderar(codigo, 'revelada', (transacao, ref, sala) => {
      transacao.update(ref, {
        status: 'votando',
        ciclo: sala.ciclo + 1,
        pontuacaoFinal: '',
        ajustePontuacao: deleteField(),
      });
    });
  }

  definirPontuacao(codigo: string, edicao: EdicaoPontuacao): Promise<void> {
    return comServidor(() =>
      this.alterar(codigo, (transacao, ref, sala) => {
        conferirEdicao(sala, edicao.anterior);
        transacao.update(ref, {
          pontuacaoFinal: edicao.pontuacaoFinal,
          ajustePontuacao: edicao.ajustePontuacao ?? deleteField(),
        });
      })
    );
  }

  iniciarRodada(codigo: string, descricao: string, destino: DestinoDaRodada): Promise<void> {
    return comServidor(() =>
      this.alterar(codigo, async (transacao, ref, sala) => {
        if (sala.status !== 'revelada' || sala.ciclo !== destino.ciclo) {
          throw new OperacaoInvalidaError('A votação mudou. Confira a história atual.');
        }
        if (destino.tipo === 'refinar') {
          const voto = await transacao.get(this.refVoto(codigo, sala.ciclo, destino.participanteComDuvida));
          if (voto.get('valor') !== '?') throw new OperacaoInvalidaError('Confira as dúvidas da rodada.');
          transacao.set(doc(ref, 'refinamentos', String(sala.rodada)), { descricao: sala.descricao });
        } else {
          this.arquivar(transacao, ref, sala, destino.resultado);
        }
        transacao.update(ref, {
          descricao,
          status: 'votando',
          rodada: sala.rodada + 1,
          ciclo: sala.ciclo + 1,
          pontuacaoFinal: '',
          ajustePontuacao: deleteField(),
        });
      })
    );
  }

  encerrar(codigo: string, resultado: ResultadoDaRodada | undefined): Promise<void> {
    return comServidor(() =>
      this.alterar(codigo, async (transacao, ref, sala) => {
        if (resultado && sala.status === 'revelada') this.arquivar(transacao, ref, sala, resultado);
        transacao.update(ref, { status: 'encerrada' });
      })
    );
  }

  /** Ação do moderador que só faz sentido em um status. Fora dele nada muda, o que torna o clique duplo inofensivo. */
  private moderar(
    codigo: string,
    status: Sala['status'],
    acao: (transacao: Transaction, ref: DocumentReference, sala: Sala) => void
  ): Promise<void> {
    return comServidor(() =>
      this.alterar(codigo, async (transacao, ref, sala) => {
        if (sala.status === status) acao(transacao, ref, sala);
      })
    );
  }

  private async alterar(
    codigo: string,
    acao: (transacao: Transaction, ref: DocumentReference, sala: Sala) => void | Promise<void>
  ): Promise<void> {
    const ref = this.refSala(codigo);
    await this.enviarVotoPendente();
    return runTransaction(this.firestore, async transacao => {
      const sala = lerSala(await transacao.get(ref));
      if (sala.status === 'encerrada') throw new SalaEncerradaError();
      await acao(transacao, ref, sala);
    });
  }

  /**
   * O voto segue por outra conexão e pode chegar depois da transação. Sem esta espera, quem vota e revela em
   * seguida perde o próprio voto. Ela tem limite porque, se o servidor não responde, é a transação que avisa.
   */
  private enviarVotoPendente(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<void>(resolver => {
      timer = setTimeout(resolver, LIMITE_ESPERA_VOTO_MS);
    });
    return Promise.race([waitForPendingWrites(this.firestore), limite]).finally(() => clearTimeout(timer));
  }

  /** Parte da sala lida na transação: a da tela pode não ter ainda a última pontuação escolhida. */
  private arquivar(
    transacao: Transaction,
    ref: DocumentReference,
    { rodada, descricao, pontuacaoFinal, ajustePontuacao }: Sala,
    { votos, sugestao }: ResultadoDaRodada
  ): void {
    transacao.set(doc(ref, 'rodadas', `${rodada}`), {
      descricao,
      pontuacaoFinal: pontuacaoFinal || sugestao,
      ...(ajustePontuacao ? { ajustePontuacao } : {}),
      votos,
      encerradaEm: serverTimestamp(),
    });
  }

  private refSala(codigo: string): DocumentReference {
    return doc(this.firestore, 'salas', codigo);
  }

  private refParticipante(codigo: string, uid: string): DocumentReference {
    return doc(this.refSala(codigo), 'participantes', uid);
  }

  private refVoto(codigo: string, ciclo: number, uid: string): DocumentReference {
    return doc(this.refSala(codigo), 'votacoes', `${ciclo}`, 'votos', uid);
  }

  private refPausa(codigo: string, ciclo: number): DocumentReference {
    return doc(this.refSala(codigo), 'votacoes', String(ciclo), 'pausas', 'atual');
  }
}

function lerPausa(documento: DocumentSnapshot): RegistroPausa | undefined {
  const dados = documento.data();
  if (!dados) return undefined;
  const { tentativa, estado, total, minutos, inicio } = dados;
  return {
    tentativa,
    estado,
    total,
    minutos,
    inicio: (inicio as Timestamp).toMillis(),
    encerradaEm: dados['encerradaEm']?.toMillis(),
  };
}

function observar(ref: DocumentReference): Observable<DocumentSnapshot>;
function observar(ref: Query): Observable<QuerySnapshot>;
/**
 * Acompanha um documento ou coleção a partir da primeira resposta do servidor. Antes dela o cache
 * pode estar incompleto, e uma sala apenas não carregada pareceria inexistente.
 */
function observar(ref: DocumentReference | Query): Observable<DocumentSnapshot | QuerySnapshot> {
  return new Observable(inscrito => {
    let sincronizado = false;
    const emitir = (instantaneo: DocumentSnapshot | QuerySnapshot) => {
      sincronizado ||= !instantaneo.metadata.fromCache;
      if (sincronizado) inscrito.next(instantaneo);
    };
    const falhar = (erro: unknown) => inscrito.error(traduzir(erro));
    const opcoes = { includeMetadataChanges: true };

    return ref instanceof DocumentReference
      ? onSnapshot(ref, opcoes, emitir, falhar)
      : onSnapshot(ref, opcoes, emitir, falhar);
  });
}

function novoParticipante({ nome, tipo }: Identificacao, coresEmUso: string[]) {
  return { nome, tipo, cor: escolherCor(coresEmUso), cicloVotado: 0, entrouEm: serverTimestamp() };
}

function lerSala(documento: DocumentSnapshot): Sala {
  const dados = documento.data();
  if (!dados) throw new SalaNaoEncontradaError();
  const { donoId, descricao, status, rodada, ciclo, pontuacaoFinal, ajustePontuacao } = dados as Omit<Sala, 'codigo'>;
  return { codigo: documento.id, donoId, descricao, status, rodada, ciclo, pontuacaoFinal, ajustePontuacao };
}

function lerParticipante(documento: DocumentSnapshot): Participante {
  const dados = documento.data({ serverTimestamps: 'estimate' })!;
  return {
    id: documento.id,
    nome: dados['nome'],
    cor: dados['cor'],
    tipo: dados['tipo'],
    cicloVotado: dados['cicloVotado'],
    entrouEm: (dados['entrouEm'] as Timestamp).toDate(),
  };
}

function lerRodada(documento: DocumentSnapshot): Rodada {
  const dados = documento.data({ serverTimestamps: 'estimate' })!;
  return {
    numero: Number(documento.id),
    descricao: dados['descricao'],
    pontuacaoFinal: dados['pontuacaoFinal'],
    ajustePontuacao: dados['ajustePontuacao'],
    votos: dados['votos'] as VotoDaRodada[],
    encerradaEm: (dados['encerradaEm'] as Timestamp).toDate(),
  };
}

/** Para o que depende de resposta do servidor. Sem internet, avisa na hora em vez de insistir por vários segundos. */
async function comServidor<T>(acao: () => Promise<T>): Promise<T> {
  if (!navigator.onLine)
    throw new OperacaoInvalidaError('Você está sem internet. Tente de novo quando a conexão voltar.');
  return traduzirErros(acao);
}

async function traduzirErros<T>(acao: () => Promise<T>): Promise<T> {
  try {
    return await acao();
  } catch (erro) {
    throw traduzir(erro);
  }
}

function traduzir(erro: unknown): unknown {
  if (erro instanceof ErroAmigavel || !(erro instanceof FirebaseError)) return erro;
  switch (erro.code) {
    case 'permission-denied':
      return new OperacaoInvalidaError('A sala mudou enquanto você fazia isso. Confira a tela e tente de novo.', {
        cause: erro,
      });
    case 'unavailable':
    case 'deadline-exceeded':
      return new OperacaoInvalidaError('Sem resposta do servidor. Confira sua conexão e tente de novo.', {
        cause: erro,
      });
    default:
      return erro;
  }
}
