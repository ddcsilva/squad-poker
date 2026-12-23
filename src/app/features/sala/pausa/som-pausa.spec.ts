import { TestBed } from '@angular/core/testing';
import { SomPausa } from './som-pausa';

describe('SomPausa', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('lembra o silêncio mesmo ao abrir outra sala', () => {
    const som = TestBed.inject(SomPausa);
    expect(som.ligado()).toBe(true);
    som.alternar();
    TestBed.resetTestingModule();
    expect(TestBed.inject(SomPausa).ligado()).toBe(false);
  });

  it('preserva a preferência quando o navegador não oferece áudio', () => {
    vi.stubGlobal('AudioContext', undefined);
    const som = TestBed.inject(SomPausa);
    som.testar();
    som.avisar('sala/1/1');
    expect(som.bloqueado()).toBe(true);
    expect(som.ligado()).toBe(true);
  });

  it('não deixa um toque agendado quando o áudio está suspenso', () => {
    const resume = vi.fn();
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'suspended';
        resume = resume;
        close = () => Promise.resolve();
      }
    );
    const som = TestBed.inject(SomPausa);
    som.preparar();
    som.avisar('sala/1/1');
    expect(resume).not.toHaveBeenCalled();
    expect(som.bloqueado()).toBe(true);
  });
});
