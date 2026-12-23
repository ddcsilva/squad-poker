import { afterNextRender, DestroyRef, DOCUMENT, inject, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { recuperarFoco } from '@shared/foco/recuperar-foco';
import { filter, skip } from 'rxjs';

/** Depois de trocar de página, leva o foco ao conteúdo da página nova. Chamar em um contexto de injeção. */
export function acompanharFocoNaNavegacao(): void {
  const document = inject(DOCUMENT);
  const injector = inject(Injector);

  inject(Router)
    .events.pipe(
      filter(evento => evento instanceof NavigationEnd),
      skip(1),
      takeUntilDestroyed(inject(DestroyRef))
    )
    .subscribe(() => afterNextRender(() => recuperarFoco(document), { injector }));
}
