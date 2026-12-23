import { Component, inject } from '@angular/core';
import { Icone } from '@shared/ui/icone/icone';
import { Tema } from './tema';

@Component({
  selector: 'app-botao-tema',
  imports: [Icone],
  template: `
    <button
      type="button"
      class="grid size-11 place-items-center rounded-lg text-marca-texto transition-colors hover:bg-marca/10"
      [attr.aria-label]="tema.atual() === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'"
      (click)="tema.alternar()">
      <app-icone [nome]="tema.atual() === 'claro' ? 'lua' : 'sol'" />
    </button>
  `,
})
export class BotaoTema {
  protected readonly tema = inject(Tema);
}
