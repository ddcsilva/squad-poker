import {
  afterNextRender,
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { recuperarFoco } from '../../foco/recuperar-foco';

let sequencia = 0;

/**
 * Janela sobre a página, aberta enquanto o componente existir. O elemento nativo prende o foco,
 * fecha com Escape e devolve o foco a quem a abriu.
 */
@Component({
  selector: 'app-dialogo',
  template: `
    <dialog
      #dialogo
      [attr.closedby]="bloqueado() ? 'none' : 'any'"
      (cancel)="aoCancelar($event)"
      class="m-auto w-[min(28rem,calc(100vw-2rem))] dialogo-abre overscroll-contain rounded-xl border border-borda bg-superficie p-6 text-texto shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
      [attr.aria-labelledby]="tituloId"
      (close)="aoFechar(dialogo.returnValue)">
      <h2 [id]="tituloId" class="mb-2 text-lg font-medium">{{ titulo() }}</h2>
      <ng-content />
    </dialog>
  `,
})
export class Dialogo {
  readonly bloqueado = input(false);
  readonly titulo = input.required<string>();
  /** Emite a resposta dada a `fechar`, ou vazio quando a pessoa desistiu. */
  readonly fechou = output<string>();

  protected readonly tituloId = `dialogo-titulo-${sequencia++}`;

  private readonly document = inject(DOCUMENT);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const dialogo = this.dialogo().nativeElement;
      dialogo.showModal();
      // Fallback para navegadores que ainda não reconhecem closedby.
      if ('closedBy' in dialogo) return;
      const elemento = dialogo as HTMLDialogElement;
      const aoClicar = (evento: MouseEvent) => this.aoClicarNoFundo(evento);
      elemento.addEventListener('click', aoClicar);
      destroyRef.onDestroy(() => elemento.removeEventListener('click', aoClicar));
    });
  }

  fechar(resposta = ''): void {
    this.dialogo().nativeElement.close(resposta);
  }

  protected aoCancelar(evento: Event): void {
    if (this.bloqueado()) evento.preventDefault();
  }

  private aoClicarNoFundo(evento: MouseEvent): void {
    if (this.bloqueado()) return;
    const dialogo = this.dialogo().nativeElement;
    if (evento.target !== dialogo || (evento.clientX === 0 && evento.clientY === 0)) return;

    const { left, right, top, bottom } = dialogo.getBoundingClientRect();
    const fora = evento.clientX < left || evento.clientX > right || evento.clientY < top || evento.clientY > bottom;
    if (fora) this.fechar();
  }

  protected aoFechar(resposta: string): void {
    // Quem abriu a janela pode ter saído da tela enquanto ela estava aberta.
    recuperarFoco(this.document);
    this.fechou.emit(resposta);
  }
}
