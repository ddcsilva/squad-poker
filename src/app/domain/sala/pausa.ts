import { OperacaoInvalidaError } from './sala-errors';

export type DuracaoPausa = 5 | 10 | 15;
/** A duração aprova o pedido. */
export type DecisaoPausa = DuracaoPausa | 'recusar' | 'encerrar';

/** A tentativa identifica um grupo de pedidos da mesma votação, sem identificar pessoas. */
export interface RegistroPausa {
  tentativa: number;
  estado: 'pendente' | 'ativa' | 'recusada' | 'encerrada';
  total: number;
  /** Hora do servidor, em milissegundos. A aprovação reinicia o relógio. */
  inicio: number;
  /** Apenas para encerramento antecipado. */
  encerradaEm?: number;
  minutos: 0 | DuracaoPausa;
}

export function prazoPausa(pausa: RegistroPausa) {
  if (pausa.estado === 'pendente') return pausa.inicio + 60_000;
  if (pausa.estado === 'ativa') return pausa.inicio + pausa.minutos * 60_000;
  return undefined;
}

export function contarPausa(pausa: RegistroPausa | undefined, agora: number) {
  if (!pausa) return undefined;
  const fim = prazoPausa(pausa);
  if (!fim || agora >= fim) return undefined;
  const segundos = Math.ceil((fim - Math.max(agora, pausa.inicio)) / 1000);
  return { ...pausa, fim, segundos };
}

/** Uma repetição da transação só pode aderir à tentativa que a pessoa viu ao tocar na carta. */
export function tipoDePedido(atual: RegistroPausa | undefined, tentativa: number, comprovante?: number) {
  if (tentativa === (atual?.tentativa ?? 0) + 1) return 'abrir';
  if (atual?.tentativa === tentativa && atual.estado === 'pendente') {
    return comprovante === tentativa ? 'duplicado' : 'aderir';
  }
  throw new OperacaoInvalidaError('O pedido de pausa já foi resolvido.');
}

export function decidirPausa(atual: RegistroPausa | undefined, tentativa: number, decisao: DecisaoPausa) {
  const esperado = decisao === 'encerrar' ? 'ativa' : 'pendente';
  if (atual?.tentativa !== tentativa || atual.estado !== esperado) {
    throw new OperacaoInvalidaError('A pausa mudou. Confira a rodada atual.');
  }
  if (decisao === 'encerrar') return { estado: 'encerrada' } as const;
  if (decisao === 'recusar') return { estado: 'recusada' } as const;
  return { estado: 'ativa', minutos: decisao } as const;
}
