import { Component, inject } from '@angular/core';
import { Icone } from '../icone/icone';
import { Avisos } from './avisos';

@Component({
  selector: 'app-lista-avisos',
  imports: [Icone],
  template: `
    <div class="pointer-events-none fixed inset-x-4 top-4 z-10 flex flex-col items-center gap-2">
      @for (aviso of avisos.visiveis(); track aviso.id) {
        <div
          class="pointer-events-auto flex max-w-md aviso-entra items-center gap-2.5 rounded-lg py-1.5 ps-3.5 pe-1.5 text-white shadow-lg"
          [class]="aviso.tipo === 'erro' ? 'bg-perigo' : 'bg-marca-forte'"
          [attr.role]="aviso.tipo === 'erro' ? 'alert' : 'status'"
          [attr.aria-live]="aviso.tipo === 'erro' ? 'assertive' : 'polite'"
          (mouseenter)="avisos.pausar(aviso.id)"
          (mouseleave)="avisos.retomar(aviso.id)"
          (focusin)="avisos.pausar(aviso.id)"
          (focusout)="avisos.retomar(aviso.id)">
          <app-icone [nome]="aviso.tipo === 'erro' ? 'alerta' : 'certo'" class="shrink-0" />
          <p class="py-2 text-sm">{{ aviso.texto }}</p>
          @if (aviso.acao; as acao) {
            <button
              type="button"
              class="min-h-11 shrink-0 rounded-lg px-2 text-sm font-medium underline hover:bg-white/10"
              (click)="acao.executar()">
              {{ acao.rotulo }}
            </button>
          }
          <button
            type="button"
            class="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/15"
            aria-label="Fechar aviso"
            title="Fechar aviso"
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
