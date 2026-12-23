export type TipoParticipacao = 'participante' | 'espectador';

export type StatusSala = 'votando' | 'revelada' | 'encerrada';

export interface AjustePontuacao {
  sugestaoOriginal: string;
  justificativa: string;
}

export interface Sala {
  codigo: string;
  donoId: string;
  descricao: string;
  status: StatusSala;
  rodada: number;
  /** Aumenta a cada nova rodada ou nova votação. Um voto só vale no ciclo em que foi dado. */
  ciclo: number;
  /** Pontuação escolhida pelo moderador. Vazia enquanto vale a sugerida pelos votos. */
  pontuacaoFinal: string;
  ajustePontuacao?: AjustePontuacao;
}

export interface Participante {
  id: string;
  nome: string;
  cor: string;
  tipo: TipoParticipacao;
  /** Último ciclo em que a pessoa votou. Mostra quem já votou sem expor o voto. */
  cicloVotado: number;
  entrouEm: Date;
}

export interface VotoDaRodada {
  participanteId: string;
  nome: string;
  cor: string;
  valor: string;
}

/** Rodada concluída, guardada no histórico. */
export interface Rodada {
  numero: number;
  descricao: string;
  pontuacaoFinal: string;
  ajustePontuacao?: AjustePontuacao;
  votos: VotoDaRodada[];
  encerradaEm: Date;
}

/** Quem está entrando em uma sala. */
export interface Identificacao {
  id: string;
  nome: string;
  tipo: TipoParticipacao;
}
