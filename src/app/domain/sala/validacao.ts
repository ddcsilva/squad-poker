import { codigoSalaValido, normalizarCodigoSala } from './codigo-sala';
import { CARTAS } from './votacao';

/** Os mesmos limites valem em firestore.rules. */
export const LIMITES = {
  nome: { minimo: 2, maximo: 50 },
  descricao: { minimo: 3, maximo: 200 },
  pontuacao: 100,
  justificativa: 200,
} as const;

/** Une letras e acentos separados e tira espaços das pontas e repetidos. O Angular já escapa o texto ao exibir, então nada mais é removido. */
export function limparTexto(texto: string): string {
  return texto.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** Devolve a mensagem de erro, ou undefined quando o nome é válido. */
export function validarNome(texto: string): string | undefined {
  const nome = limparTexto(texto);
  if (!nome) return 'Digite seu nome.';
  if (nome.length < LIMITES.nome.minimo) return `Use pelo menos ${LIMITES.nome.minimo} caracteres.`;
  if (nome.length > LIMITES.nome.maximo) return `Use no máximo ${LIMITES.nome.maximo} caracteres.`;
  return undefined;
}

export function validarDescricao(texto: string): string | undefined {
  const descricao = limparTexto(texto);
  if (!descricao) return 'Descreva o que o time vai estimar.';
  if (descricao.length < LIMITES.descricao.minimo) return `Use pelo menos ${LIMITES.descricao.minimo} caracteres.`;
  if (descricao.length > LIMITES.descricao.maximo) return `Use no máximo ${LIMITES.descricao.maximo} caracteres.`;
  return undefined;
}

export function validarCodigo(texto: string): string | undefined {
  const codigo = normalizarCodigoSala(texto);
  if (!codigo) return 'Digite o código da sala.';
  if (!codigoSalaValido(codigo)) return 'O código tem 8 letras e números, como K7QM-2XPD.';
  return undefined;
}

/**
 * Lê a pontuação final: uma carta do baralho ou um número de 0 a 100, com vírgula ou ponto.
 * Devolve undefined quando o texto não é uma pontuação válida.
 */
export function lerPontuacao(texto: string): string | undefined {
  const limpo = texto.trim();
  if (!limpo || (CARTAS as readonly string[]).includes(limpo)) return limpo;
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(limpo)) return undefined;

  const numero = Number(limpo.replace(',', '.'));
  return numero <= LIMITES.pontuacao ? String(numero).replace('.', ',') : undefined;
}
