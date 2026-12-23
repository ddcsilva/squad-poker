export const CARTAS = ['1', '2', '3', '5', '8', '13', '21', '?', '☕'] as const;

export interface Apuracao {
  total: number;
  /** Cartas que receberam votos, na ordem do baralho. */
  distribuicao: { carta: string; votos: number }[];
  /** Mais de uma carta indica empate. */
  maisVotadas: string[];
  /** Pontuação sugerida: a carta mais votada, desde que seja um número e não haja empate. */
  sugestao: string;
}

export function apurar(votos: readonly string[]): Apuracao {
  const distribuicao = CARTAS.map(carta => ({ carta, votos: votos.filter(voto => voto === carta).length })).filter(
    item => item.votos > 0
  );
  const maiorContagem = Math.max(0, ...distribuicao.map(item => item.votos));
  const maisVotadas = distribuicao.filter(item => item.votos === maiorContagem).map(item => item.carta);
  const [unica] = maisVotadas;

  return {
    total: votos.length,
    distribuicao,
    maisVotadas,
    sugestao: maisVotadas.length === 1 && Number.isFinite(Number(unica)) ? unica : '',
  };
}
