import { DOCUMENT, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { Avisos } from '@shared/ui/avisos/avisos';
import { filter, fromEvent, interval, merge, throttleTime } from 'rxjs';

const UMA_HORA = 60 * 60 * 1000;

/**
 * Avisa quando há uma versão nova. A página recarrega só quando a pessoa pede: a sala e o voto
 * estão no servidor, mas ela pode estar no meio de um formulário. Chamar em um contexto de injeção.
 */
export function acompanharVersoes(): void {
  const atualizacoes = inject(SwUpdate);
  const avisos = inject(Avisos);
  const document = inject(DOCUMENT);
  if (!atualizacoes.isEnabled) return;

  const recarregar = () => {
    atualizacoes
      .activateUpdate()
      .catch(() => undefined)
      .finally(() => document.location.reload());
  };

  atualizacoes.versionUpdates
    .pipe(
      filter(({ type }) => type === 'VERSION_READY'),
      takeUntilDestroyed()
    )
    .subscribe(() =>
      avisos.mostrar('Há uma versão nova do app.', {
        acao: { rotulo: 'Atualizar', executar: recarregar },
        duracao: 0,
      })
    );

  // O cache perdeu arquivos desta versão, e só uma recarga busca a atual.
  atualizacoes.unrecoverable.pipe(takeUntilDestroyed()).subscribe(({ reason }) => {
    console.error(reason);
    avisos.mostrar('Esta versão do app não está mais disponível.', {
      tipo: 'erro',
      acao: { rotulo: 'Recarregar', executar: recarregar },
      duracao: 0,
    });
  });

  // O service worker procura versões ao abrir a página. Quem deixa a aba aberta por dias depende disto.
  const voltouParaAba = fromEvent(document, 'visibilitychange').pipe(filter(() => !document.hidden));
  merge(interval(UMA_HORA), voltouParaAba)
    .pipe(throttleTime(UMA_HORA), takeUntilDestroyed())
    // Falha quando não há internet; a próxima verificação tenta de novo.
    .subscribe(() => atualizacoes.checkForUpdate().catch(() => false));
}
