import { Component, computed, inject } from '@angular/core';
import { Icone } from '@shared/ui/icone/icone';
import { Tema } from './tema';

@Component({
  selector: 'app-botao-tema',
  imports: [Icone],
  template: `
    <button
      type="button"
      class="grid size-11 place-items-center rounded-lg text-marca-texto transition-[background-color,transform] hover:bg-marca/10 active:scale-95"
      [attr.aria-label]="rotulo()"
      [title]="rotulo()"
      (click)="tema.alternar()">
      <app-icone
        class="transition-transform duration-200 ease-out"
        [class.rotate-90]="tema.atual() === 'escuro'"
        [nome]="tema.atual() === 'claro' ? 'lua' : 'sol'" />
    </button>
  `,
})
export class BotaoTema {
  protected readonly tema = inject(Tema);
  protected readonly rotulo = computed(() => (this.tema.atual() === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'));
}
