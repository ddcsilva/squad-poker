import { Component, inject } from '@angular/core';
import { Icone } from '../icone/icone';
import { Avisos } from './avisos';

@Component({
  selector: 'app-lista-avisos',
  imports: [Icone],
  template: `
    <div aria-live="polite" class="pointer-events-none fixed inset-x-4 top-4 z-10 flex flex-col items-center gap-2">
      @for (aviso of avisos.visiveis(); track aviso.id) {
        <div
          class="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg py-1.5 ps-4 pe-1.5 text-white shadow-lg"
          [class]="aviso.tipo === 'erro' ? 'bg-perigo' : 'bg-marca-forte'">
          <p class="py-2">{{ aviso.texto }}</p>
          @if (aviso.acao; as acao) {
            <button type="button" class="min-h-11 shrink-0 px-2 font-medium underline" (click)="acao.executar()">
              {{ acao.rotulo }}
            </button>
          }
          <button
            type="button"
            class="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/15"
            aria-label="Fechar aviso"
            (click)="avisos.fechar(aviso.id)">
            <app-icone nome="fechar" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ListaAvisos {
  protected readonly avisos = inject(Avisos);
}
