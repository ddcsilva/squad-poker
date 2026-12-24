import { TestBed } from '@angular/core/testing';
import { Avisos } from './avisos';

describe('Avisos', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('remove avisos duplicados pelo texto e reinicia o temporizador', () => {
    const avisos = TestBed.inject(Avisos);
    avisos.mostrar('Convite copiado.', { duracao: 4000 });
    vi.advanceTimersByTime(3000);

    avisos.mostrar('Convite copiado.', { duracao: 4000 });
    expect(avisos.visiveis()).toHaveLength(1);

    vi.advanceTimersByTime(3000);
    expect(avisos.visiveis()).toHaveLength(1);

    vi.advanceTimersByTime(1000);
    expect(avisos.visiveis()).toEqual([]);
  });

  it('pausa e retoma o fechamento automático', () => {
    const avisos = TestBed.inject(Avisos);
    avisos.mostrar('Ação concluída.', { duracao: 4000 });
    const [{ id }] = avisos.visiveis();

    vi.advanceTimersByTime(2500);
    avisos.pausar(id);
    vi.advanceTimersByTime(10_000);
    expect(avisos.visiveis()).toHaveLength(1);

    avisos.retomar(id);
    vi.advanceTimersByTime(1400);
    expect(avisos.visiveis()).toHaveLength(1);

    vi.advanceTimersByTime(100);
    expect(avisos.visiveis()).toEqual([]);
  });

  it('não conta o tempo em que a página ficou em segundo plano', () => {
    const avisos = TestBed.inject(Avisos);
    const oculta = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    const mudarPara = (valor: boolean) => {
      oculta.mockReturnValue(valor);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    try {
      avisos.mostrar('Antes de sair da aba.', { duracao: 4000 });
      vi.advanceTimersByTime(1000);
      mudarPara(true);
      avisos.mostrar('Em outra aba.', { duracao: 4000 });
      vi.advanceTimersByTime(60_000);
      expect(avisos.visiveis()).toHaveLength(2);

      mudarPara(false);
      vi.advanceTimersByTime(3000);
      expect(avisos.visiveis()).toMatchObject([{ texto: 'Em outra aba.' }]);
      vi.advanceTimersByTime(1000);
      expect(avisos.visiveis()).toEqual([]);
    } finally {
      oculta.mockRestore();
    }
  });

  it('mantém aviso persistente até o fechamento manual', () => {
    const avisos = TestBed.inject(Avisos);
    avisos.mostrar('Há uma versão nova.', { duracao: 0 });
    vi.advanceTimersByTime(60_000);
    expect(avisos.visiveis()).toHaveLength(1);

    avisos.fechar(avisos.visiveis()[0].id);
    expect(avisos.visiveis()).toEqual([]);
  });
});
