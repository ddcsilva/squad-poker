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
    ['Joa\u0303o', 'João'],
    ['Resposta em <200ms – “rápida”', 'Resposta em <200ms – “rápida”'],
  ])('escreve %s como %s', (texto, esperado) => {
    expect(paraPdf(texto)).toBe(esperado);
  });

  it('mostra o ajuste e soma a pontuação final, preservando a sugestão e os votos', () => {
    const resultado = rodada(1);
    const conteudo = gerarPdf(
      [
        {
          ...resultado,
          votos: resultado.votos.map((voto, i) => ({ ...voto, valor: i === 0 ? '8' : '13' })),
          pontuacaoFinal: '8',
          ajustePontuacao: { sugestaoOriginal: '13', justificativa: 'Reuso do login' },
        },
      ],
      SALA
    ).output();
    expect(conteudo).toContain('Total: 8 pts');
    expect(conteudo).toContain('Ajustada pelo moderador');
    expect(conteudo).toContain('Sugestão original: 13');
    expect(conteudo).toContain('Justificativa: Reuso do login');
  });

  it('exporta só os títulos a refinar, inclusive sem rodadas concluídas', () => {
    const pendentes = ['Acesso externo', 'Recuperar senha'];
    const lista = gerarPdf([], SALA, undefined, pendentes).output();
    expect(lista).toContain('A refinar');
    expect(lista).toContain('Acesso externo');
    expect(lista).not.toContain('Participante');
    expect(lista).not.toContain('Total:');
    const misto = gerarPdf([rodada(2)], SALA, undefined, pendentes).output();
    expect(misto).toContain('1 rodada');
    expect(misto).toContain('Total: 5 pts');
    expect(misto).toContain('Recuperar senha');
    const longos = Array.from({ length: 40 }, (_, i) => 'História '.repeat(20) + i);
    expect(gerarPdf([], SALA, undefined, longos).getNumberOfPages()).toBeGreaterThan(1);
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

  it('lida com rodada sem votos e participante com nome sem caracteres latinos', () => {
    const pdf = gerarPdf(
      [
        {
          numero: 1,
          descricao: 'Revisão geral',
          pontuacaoFinal: '3',
          votos: [],
          encerradaEm: new Date(2026, 11, 23, 14, 30),
        },
        {
          numero: 2,
          descricao: 'Outra história',
          pontuacaoFinal: '5',
          votos: [{ participanteId: 'u1', nome: '山田', cor: '#1d6fb8', valor: '5' }],
          encerradaEm: new Date(2026, 11, 23, 14, 35),
        },
      ],
      SALA
    );
    const conteudo = pdf.output();
    expect(conteudo).toContain('Nenhum voto registrado nesta rodada.');
    expect(conteudo).toContain('Participante');
    expect(conteudo).toContain('Total: 8 pts');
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
