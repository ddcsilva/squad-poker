import { afterNextRender, Component, DOCUMENT, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { recuperarFoco } from '../../foco/recuperar-foco';

let sequencia = 0;

/**
 * Janela sobre a página, aberta enquanto o componente existir. O elemento nativo prende o foco,
 * fecha com Escape e devolve o foco a quem a abriu.
 */
@Component({
  selector: 'app-dialogo',
  // Sem caixa própria, para não ocupar um espaço vazio no layout de quem abre a janela.
  host: { class: 'contents' },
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
    afterNextRender(() => {
      const dialogo = this.dialogo().nativeElement;
      dialogo.showModal();
      if (!('closedBy' in dialogo)) this.fecharAoClicarNoFundo(dialogo);
    });
  }

  fechar(resposta = ''): void {
    this.dialogo().nativeElement.close(resposta);
  }

  protected aoCancelar(evento: Event): void {
    if (this.bloqueado()) evento.preventDefault();
  }

  /** Para navegadores que ainda não reconhecem closedby. */
  private fecharAoClicarNoFundo(dialogo: HTMLDialogElement): void {
    // Selecionar um texto e soltar o mouse fora da janela também gera um clique no fundo.
    let pressionouNoFundo = false;
    dialogo.addEventListener('pointerdown', evento => (pressionouNoFundo = noFundo(dialogo, evento)));
    dialogo.addEventListener('click', evento => {
      if (pressionouNoFundo && noFundo(dialogo, evento) && !this.bloqueado()) this.fechar();
    });
  }

  protected aoFechar(resposta: string): void {
    // Quem abriu a janela pode ter saído da tela enquanto ela estava aberta.
    recuperarFoco(this.document);
    this.fechou.emit(resposta);
  }
}

/** O fundo faz parte do elemento <dialog>, mas fica fora do retângulo da janela. */
function noFundo(dialogo: HTMLDialogElement, { target, clientX, clientY }: MouseEvent): boolean {
  const { left, right, top, bottom } = dialogo.getBoundingClientRect();
  return target === dialogo && (clientX < left || clientX > right || clientY < top || clientY > bottom);
}
