import { afterNextRender, Component, DOCUMENT, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { recuperarFoco } from '../../foco/recuperar-foco';

/**
 * Janela sobre a página, aberta enquanto o componente existir. O elemento nativo prende o foco,
 * fecha com Escape e devolve o foco a quem a abriu.
 */
@Component({
  selector: 'app-dialogo',
  template: `
    <dialog
      #dialogo
      closedby="any"
      class="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-borda bg-superficie p-6 text-texto backdrop:bg-black/50"
      [attr.aria-label]="titulo()"
      (close)="aoFechar(dialogo.returnValue)">
      <h2 class="mb-2 text-lg font-medium">{{ titulo() }}</h2>
      <ng-content />
    </dialog>
  `,
})
export class Dialogo {
  readonly titulo = input.required<string>();
  /** Emite a resposta dada a `fechar`, ou vazio quando a pessoa desistiu. */
  readonly fechou = output<string>();

  private readonly document = inject(DOCUMENT);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    afterNextRender(() => this.dialogo().nativeElement.showModal());
  }

  fechar(resposta = ''): void {
    this.dialogo().nativeElement.close(resposta);
  }

  protected aoFechar(resposta: string): void {
    // Quem abriu a janela pode ter saído da tela enquanto ela estava aberta.
    recuperarFoco(this.document);
    this.fechou.emit(resposta);
  }
}
