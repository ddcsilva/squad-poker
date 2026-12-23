import { apurar, descreverApuracao, ehConsenso, somarPontuacoes } from './votacao';

describe('apurar', () => {
  it('sugere a carta mais votada', () => {
    const apuracao = apurar(['5', '8', '5']);

    expect(apuracao.maisVotadas).toEqual(['5']);
    expect(apuracao.sugestao).toBe('5');
    expect(apuracao.total).toBe(3);
  });

  it('não sugere pontuação quando há empate', () => {
    const apuracao = apurar(['5', '8']);

    expect(apuracao.maisVotadas).toEqual(['5', '8']);
    expect(apuracao.sugestao).toBe('');
  });

  it.each(['?', '☕'])('não sugere %s como pontuação', carta => {
    const apuracao = apurar([carta, carta, '3']);

    expect(apuracao.maisVotadas).toEqual([carta]);
    expect(apuracao.sugestao).toBe('');
  });

  it('distribui os votos na ordem do baralho, não na ordem em que chegaram', () => {
    expect(apurar(['☕', '13', '2', '13']).distribuicao).toEqual([
      { carta: '2', votos: 1 },
      { carta: '13', votos: 2 },
      { carta: '☕', votos: 1 },
    ]);
  });

  it('aceita uma votação sem votos', () => {
    expect(apurar([])).toEqual({ total: 0, distribuicao: [], maisVotadas: [], sugestao: '' });
  });
});

describe('descreverApuracao', () => {
  it.each([
    [[], 'Ninguém votou nesta rodada.'],
    [['5'], 'Só uma pessoa votou, e escolheu 5.'],
    [['5', '5', '5'], 'Consenso: as 3 pessoas escolheram 5.'],
    [['5', '5', '8'], 'A carta mais votada foi 5, com 2 de 3 votos.'],
    [['3', '8', '☕'], 'Empate entre 3, 8 e café. Vale conversar e votar de novo.'],
  ])('resume %j', (votos, frase) => {
    expect(descreverApuracao(apurar(votos))).toBe(frase);
  });
});

describe('ehConsenso', () => {
  it('não comemora quando todos têm dúvidas', () => {
    const resultado = apurar(['?', '?']);
    expect(ehConsenso(resultado)).toBe(false);
    expect(descreverApuracao(resultado)).toContain('esclarecer');
    expect(apurar(['8', '8', '?']).sugestao).toBe('8');
    expect(apurar(['8', '?']).sugestao).toBe('');
  });

  it('reconhece consenso apenas com 2 ou mais votos iguais', () => {
    expect(ehConsenso(apurar([]))).toBe(false);
    expect(ehConsenso(apurar(['5']))).toBe(false);
    expect(ehConsenso(apurar(['5', '8']))).toBe(false);
    expect(ehConsenso(apurar(['5', '5']))).toBe(true);
    expect(ehConsenso(apurar(['☕', '☕']))).toBe(true);
  });
});

describe('somarPontuacoes', () => {
  it('soma valores numéricos com vírgula ou ponto e ignora cartas especiais', () => {
    expect(somarPontuacoes(['5', '1,5', '2.5', '?', '☕', ''])).toEqual({
      total: 9,
      consideradas: 3,
      formatado: '9',
    });
  });

  it('evita erro de ponto flutuante e formata em pt-BR', () => {
    expect(somarPontuacoes(['0,1', '0,2', '10,25'])).toEqual({
      total: 10.55,
      consideradas: 3,
      formatado: '10,55',
    });
  });
});
