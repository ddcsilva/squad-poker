import { descreverAjuste } from './pontuacao';

describe('histórico anterior ao registro de ajustes', () => {
  it('indica a diferença sem atribuir a decisão a alguém', () => {
    expect(descreverAjuste('8', '13')).toEqual({
      rotulo: 'Pontuação diferente da sugestão',
      sugestao: '13',
      justificativa: '',
    });
  });

  it('não marca ajustes quando o valor é equivalente ou está vazio', () => {
    expect(descreverAjuste('13,00', '13')).toBeUndefined();
    expect(descreverAjuste('', '')).toBeUndefined();
  });
});
