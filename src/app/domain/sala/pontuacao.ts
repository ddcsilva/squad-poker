import { OperacaoInvalidaError } from './sala-errors';
import { AjustePontuacao, Rodada, Sala } from './sala.model';
import { lerPontuacao, LIMITES, limparTexto } from './validacao';
import { apurar } from './votacao';

export interface EdicaoPontuacao {
  anterior: Sala;
  pontuacaoFinal: string;
  ajustePontuacao?: AjustePontuacao;
}

export function prepararEdicao(anterior: Sala, sugestao: string, texto: string, motivo: string): EdicaoPontuacao {
  const valor = lerPontuacao(texto);
  if (valor === undefined) throw new OperacaoInvalidaError('Pontuação inválida.');
  if (!valor || valor === sugestao) return { anterior, pontuacaoFinal: '' };
  const justificativa = limparTexto(motivo);
  if (justificativa.length > LIMITES.justificativa) throw new OperacaoInvalidaError('Justificativa muito longa.');
  return {
    anterior,
    pontuacaoFinal: valor,
    ajustePontuacao: { sugestaoOriginal: anterior.ajustePontuacao?.sugestaoOriginal ?? sugestao, justificativa },
  };
}

/** Executada também nas tentativas automáticas da transação, sempre contra a versão aberta no diálogo. */
export function conferirEdicao(sala: Sala, anterior: Sala): void {
  if (sala.codigo !== anterior.codigo || sala.status !== 'revelada' || sala.ciclo !== anterior.ciclo) {
    throw new OperacaoInvalidaError('A votação mudou. Confira a rodada atual.');
  }
  if (
    sala.pontuacaoFinal !== anterior.pontuacaoFinal ||
    sala.ajustePontuacao?.sugestaoOriginal !== anterior.ajustePontuacao?.sugestaoOriginal ||
    sala.ajustePontuacao?.justificativa !== anterior.ajustePontuacao?.justificativa
  ) {
    throw new OperacaoInvalidaError('A pontuação foi alterada em outra aba. Feche e reabra a edição para conferir.');
  }
}

export function descreverAjuste(final: string, sugestao: string, ajuste?: AjustePontuacao) {
  if (ajuste)
    return {
      rotulo: ajuste.sugestaoOriginal ? 'Ajustada pelo moderador' : 'Definida pelo moderador',
      sugestao: ajuste.sugestaoOriginal,
      justificativa: ajuste.justificativa,
    };
  // Históricos antigos não registram a origem da diferença.
  if (final && lerPontuacao(final) !== sugestao)
    return { rotulo: 'Pontuação diferente da sugestão', sugestao, justificativa: '' };
  return undefined;
}

export function ajusteDaRodada(rodada: Rodada) {
  const sugestao = rodada.ajustePontuacao?.sugestaoOriginal ?? apurar(rodada.votos.map(v => v.valor)).sugestao;
  return descreverAjuste(rodada.pontuacaoFinal, sugestao, rodada.ajustePontuacao);
}

export function linhasDoAjuste(rodada: Rodada): string[] {
  const info = ajusteDaRodada(rodada);
  if (!info) return [];
  return [
    info.rotulo + (info.sugestao ? ' · Sugestão original: ' + info.sugestao : ' · Sem sugestão numérica'),
    ...(info.justificativa ? ['Justificativa: ' + info.justificativa] : []),
  ];
}
