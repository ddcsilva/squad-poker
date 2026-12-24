import { TestBed } from '@angular/core/testing';
import { Tema } from './tema';

/** O jsdom não tem preferência de tema: estes testes escolhem uma e a trocam no meio do caminho. */
function simularSistema(escuro: boolean) {
  const consulta = Object.assign(new EventTarget(), { matches: escuro });
  vi.spyOn(window, 'matchMedia').mockReturnValue(consulta as unknown as MediaQueryList);
  return (agoraEscuro: boolean) => {
    consulta.matches = agoraEscuro;
    consulta.dispatchEvent(new Event('change'));
  };
}

function abrirTema(): Tema {
  const tema = TestBed.inject(Tema);
  TestBed.tick();
  return tema;
}

describe('Tema', () => {
  const raiz = document.documentElement;

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    delete raiz.dataset['tema'];
  });

  it('acompanha o sistema enquanto a pessoa não escolhe', () => {
    const mudarSistema = simularSistema(false);
    const tema = abrirTema();
    expect(tema.atual()).toBe('claro');

    mudarSistema(true);
    TestBed.tick();

    expect(tema.atual()).toBe('escuro');
    expect(raiz.dataset['tema']).toBeUndefined();
  });

  it('guarda a escolha, que vale mais que o sistema e continua na próxima visita', () => {
    const mudarSistema = simularSistema(false);
    abrirTema().alternar();
    TestBed.tick();
    expect(raiz.dataset['tema']).toBe('escuro');

    TestBed.resetTestingModule();
    const tema = abrirTema();
    expect(tema.atual()).toBe('escuro');

    mudarSistema(true);
    mudarSistema(false);
    expect(tema.atual()).toBe('escuro');
  });

  it('acompanha a escolha feita em outra aba', () => {
    simularSistema(false);
    const tema = abrirTema();
    const avisar = (key: string | null, newValue: string | null) =>
      window.dispatchEvent(new StorageEvent('storage', { key, newValue }));

    avisar('squad-poker:nome', 'escuro');
    expect(tema.atual()).toBe('claro');
    avisar('squad-poker:tema', 'escuro');
    expect(tema.atual()).toBe('escuro');
    avisar('squad-poker:tema', null);
    expect(tema.atual()).toBe('claro');
  });

  it('volta a acompanhar o sistema quando a escolha coincide com ele', () => {
    const mudarSistema = simularSistema(false);
    const tema = abrirTema();
    tema.alternar();
    tema.alternar();
    TestBed.tick();
    expect(raiz.dataset['tema']).toBeUndefined();

    mudarSistema(true);
    expect(tema.atual()).toBe('escuro');
  });
});
