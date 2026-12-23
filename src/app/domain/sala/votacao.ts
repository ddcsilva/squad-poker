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

/** O que a carta quer dizer, para quem usa leitor de tela ou passa o mouse sobre ela. */
export function significadoDaCarta(carta: string): string {
  return { '?': 'Não sei estimar', '☕': 'Preciso de uma pausa' }[carta] ?? carta;
}

/** A carta dentro de uma frase. */
export function cartaPorExtenso(carta: string): string {
  return carta === '☕' ? 'café' : carta;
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

/** Resume o resultado em uma frase. */
export function descreverApuracao({ total, distribuicao, maisVotadas }: Apuracao): string {
  if (!total) return 'Ninguém votou nesta rodada.';
  if (maisVotadas.length > 1)
    return `Empate entre ${emLista(maisVotadas.map(cartaPorExtenso))}. Vale conversar e votar de novo.`;

  const carta = cartaPorExtenso(maisVotadas[0]);
  if (total === 1) return `Só uma pessoa votou, e escolheu ${carta}.`;
  if (distribuicao.length === 1) return `Consenso: as ${total} pessoas escolheram ${carta}.`;
  const votos = distribuicao.find(item => item.carta === maisVotadas[0])!.votos;
  return `A carta mais votada foi ${carta}, com ${votos} de ${total} votos.`;
}

/** Junta os itens como em uma frase: "3, 5 e 8". */
export function emLista(itens: readonly string[]): string {
  return new Intl.ListFormat('pt-BR').format(itens);
}
