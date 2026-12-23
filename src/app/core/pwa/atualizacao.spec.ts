import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Avisos } from '@shared/ui/avisos/avisos';
import { Subject } from 'rxjs';
import { acompanharVersoes } from './atualizacao';

describe('acompanharVersoes', () => {
  const versionUpdates = new Subject<{ type: string }>();
  const unrecoverable = new Subject<{ reason: string }>();
  const checkForUpdate = vi.fn().mockRejectedValue(new Error('sem internet'));

  beforeEach(() => {
    vi.useFakeTimers();
    checkForUpdate.mockClear();
    const swUpdate = { isEnabled: true, versionUpdates, unrecoverable, checkForUpdate };
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: swUpdate }] });
    TestBed.runInInjectionContext(acompanharVersoes);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('oferece a recarga só quando a versão nova está pronta', () => {
    versionUpdates.next({ type: 'VERSION_DETECTED' });
    expect(TestBed.inject(Avisos).visiveis()).toEqual([]);

    versionUpdates.next({ type: 'VERSION_READY' });
    expect(TestBed.inject(Avisos).visiveis()).toMatchObject([{ tipo: 'info', acao: { rotulo: 'Atualizar' } }]);
  });

  it('pede para recarregar quando a versão aberta deixou de existir', () => {
    vi.spyOn(console, 'error').mockReturnValue();
    unrecoverable.next({ reason: 'arquivo ausente' });

    expect(TestBed.inject(Avisos).visiveis()).toMatchObject([{ tipo: 'erro', acao: { rotulo: 'Recarregar' } }]);
  });

  it('procura versões quando a pessoa volta para a aba, no máximo uma vez por hora', () => {
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(checkForUpdate).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(61 * 60 * 1000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(checkForUpdate).toHaveBeenCalledTimes(2);
  });
});
