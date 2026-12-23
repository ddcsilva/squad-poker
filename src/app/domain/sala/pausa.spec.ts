import { contarPausa, decidirPausa, RegistroPausa, tipoDePedido } from './pausa';

const pedido: RegistroPausa = { inicio: 1_000, tentativa: 1, total: 2, estado: 'pendente', minutos: 0 };

describe('Pausa para café', () => {
  it('o prazo começa no primeiro pedido e inclui o último segundo completo', () => {
    expect(contarPausa(pedido, 1_000)?.segundos).toBe(60);
    expect(contarPausa({ ...pedido, total: 3 }, 51_000)?.segundos).toBe(10);
    expect(contarPausa(pedido, 60_999)?.segundos).toBe(1);
    expect(contarPausa(pedido, 61_000)).toBeUndefined();
  });

  it.each([5, 10, 15] as const)('recalcula os %i minutos ao voltar de uma aba suspensa', minutos => {
    const ativa = { ...pedido, estado: 'ativa' as const, minutos };
    const fim = ativa.inicio + minutos * 60_000;
    expect(contarPausa(ativa, 0)?.segundos).toBe(minutos * 60);
    expect(contarPausa(ativa, fim - 75_200)).toMatchObject({ fim, segundos: 76 });
    expect(contarPausa(ativa, fim)).toBeUndefined();
  });

  it('não reabre a janela com adesões duplicadas ou respostas atrasadas', () => {
    expect(tipoDePedido(undefined, 1)).toBe('abrir');
    expect(tipoDePedido(pedido, 1)).toBe('aderir');
    expect(tipoDePedido(pedido, 1, 1)).toBe('duplicado');
    const recusada = { ...pedido, estado: 'recusada' as const };
    expect(contarPausa(recusada, 1_100)).toBeUndefined();
    expect(() => tipoDePedido(recusada, 1)).toThrow('já foi resolvido');
    expect(tipoDePedido(recusada, 2, 1)).toBe('abrir');
    expect(() => decidirPausa(recusada, 1, 5)).toThrow();
    expect(() => decidirPausa(pedido, 2, 10)).toThrow();
    expect(() => decidirPausa(pedido, 1, 'encerrar')).toThrow();
  });
});
