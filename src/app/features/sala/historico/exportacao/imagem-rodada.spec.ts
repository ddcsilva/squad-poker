import { encurtar, quebrarLinhas, tamanhoFontePontuacao } from './imagem-rodada';

const ctxFalso = {
  measureText: (texto: string) => ({ width: Array.from(texto).length * 10 }),
};

describe('imagem-rodada', () => {
  it.each([
    ['5', 48],
    ['13', 48],
    ['100', 36],
    ['6,5', 36],
    ['12,5', 30],
    ['99,99', 30],
  ])('escolhe fonte proporcional para "%s"', (valor, esperado) => {
    expect(tamanhoFontePontuacao(valor)).toBe(esperado);
  });

  it('encurta textos preservando emojis completos', () => {
    const resultado = encurtar(ctxFalso, 'Ana 🚀🔥✨', 60);
    expect(resultado).toBe('Ana 🚀…');
  });

  it('quebra descrições longas em múltiplas linhas dentro da largura máxima', () => {
    const linhas = quebrarLinhas(ctxFalso, 'Recuperar senha por e-mail', 120);
    expect(linhas.length).toBeGreaterThan(1);
    for (const linha of linhas) {
      expect(ctxFalso.measureText(linha).width).toBeLessThanOrEqual(120);
    }
  });
});
