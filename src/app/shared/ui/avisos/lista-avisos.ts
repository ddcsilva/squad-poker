import { Component, inject } from '@angular/core';
import { Avisos } from './avisos';

@Component({
  selector: 'app-lista-avisos',
  template: `
    <div aria-live="polite" class="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2">
      @for (aviso of avisos.visiveis(); track aviso.id) {
        <div
          class="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg px-4 py-3 text-white shadow-lg"
          [class]="aviso.tipo === 'erro' ? 'bg-red-700' : 'bg-gray-800'">
          <p class="text-sm">{{ aviso.texto }}</p>
          <button type="button" class="text-sm font-medium underline" (click)="avisos.fechar(aviso.id)">Fechar</button>
        </div>
      }
    </div>
  `,
})
export class ListaAvisos {
  protected readonly avisos = inject(Avisos);
}
