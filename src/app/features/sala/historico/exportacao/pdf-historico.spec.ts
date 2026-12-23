import { Rodada, Sala } from '@domain/sala/sala.model';
import { gerarPdf, paraPdf } from './pdf-historico';

const SALA: Sala = {
  codigo: 'K7QM2XPD',
  donoId: 'ana',
  descricao: 'Login',
  status: 'votando',
  rodada: 1,
  ciclo: 1,
  pontuacaoFinal: '',
};

describe('PDF do histórico', () => {
  it.each([
    ['☕', 'Café'],
    ['João 🚀 Conceição', 'João Conceição'],
    ['Resposta em <200ms – “rápida”', 'Resposta em <200ms – “rápida”'],
  ])('escreve %s como %s', (texto, esperado) => {
    expect(paraPdf(texto)).toBe(esperado);
  });

  it('continua em outra página quando as rodadas não cabem', () => {
    expect(gerarPdf([rodada(1)], SALA).getNumberOfPages()).toBe(1);
    expect(
      gerarPdf(
        Array.from({ length: 8 }, (_, i) => rodada(i + 1)),
        SALA
      ).getNumberOfPages()
    ).toBeGreaterThan(1);
  });

  it('quebra descrições longas dentro das margens', () => {
    const pdf = gerarPdf([{ ...rodada(1), descricao: 'Recuperar senha por e-mail '.repeat(7).trim() }], SALA);
    const linhas = pdf.output().match(/\(Recuperar senha[^)]*\)|\([^)]*por e-mail[^)]*\)/g)!;

    expect(linhas.length).toBeGreaterThan(1);
    for (const linha of linhas) expect(pdf.setFontSize(12).getTextWidth(linha.slice(1, -1))).toBeLessThanOrEqual(170);
  });

  function rodada(numero: number): Rodada {
    return {
      numero,
      descricao: `História ${numero}`,
      pontuacaoFinal: '5',
      votos: ['Ana', 'Bruno', 'Carla'].map(nome => ({ participanteId: nome, nome, cor: '#1d6fb8', valor: '☕' })),
      encerradaEm: new Date(2026, 11, 23, 14, 30),
    };
  }
});
