import { DOCUMENT, inject, Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map, merge } from 'rxjs';

/** Situação da internet, segundo o navegador. */
@Service()
export class Conexao {
  private readonly window = inject(DOCUMENT).defaultView!;

  readonly online = toSignal(
    merge(fromEvent(this.window, 'online'), fromEvent(this.window, 'offline')).pipe(
      map(() => this.window.navigator.onLine)
    ),
    { initialValue: this.window.navigator.onLine }
  );
}
