import { TestBed } from '@angular/core/testing';
import { Instalacao } from './instalacao';

describe('Instalacao', () => {
  it('guarda a oferta do navegador e a usa uma única vez', async () => {
    const instalacao = TestBed.inject(Instalacao);
    expect(instalacao.disponivel()).toBe(false);

    const prompt = vi.fn().mockResolvedValue({ outcome: 'dismissed' });
    const oferta = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
    window.dispatchEvent(oferta);
    expect(oferta.defaultPrevented).toBe(true);
    expect(instalacao.disponivel()).toBe(true);

    await instalacao.instalar();
    await instalacao.instalar();
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(instalacao.disponivel()).toBe(false);
  });

  it('some com a oferta quando o app é instalado por outro caminho', () => {
    const instalacao = TestBed.inject(Instalacao);
    window.dispatchEvent(new Event('beforeinstallprompt'));
    window.dispatchEvent(new Event('appinstalled'));

    expect(instalacao.disponivel()).toBe(false);
  });
});
