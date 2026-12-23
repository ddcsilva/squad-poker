import { Component, ElementRef, input, output, viewChildren } from '@angular/core';
import { CARTAS, significadoDaCarta } from '@domain/sala/votacao';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';

@Component({
  selector: 'app-baralho',
  imports: [CartaPoker],
  templateUrl: './baralho.html',
  styleUrl: './baralho.css',
})
export class Baralho {
  readonly escolhida = input<string>();
  readonly bloqueado = input(false);
  readonly escolher = output<string>();

  protected readonly cartas = CARTAS.map(valor => ({ valor, significado: significadoDaCarta(valor) }));
  private readonly botoes = viewChildren<ElementRef<HTMLButtonElement>>('botaoCarta');

  /** Navegação opcional pelas setas sem mudar a ordem natural do Tab. */
  protected moverFoco(evento: KeyboardEvent, indice: number): void {
    const botoes = this.botoes();
    const ultimo = botoes.length - 1;
    let destino: number | undefined;
    switch (evento.key) {
      case 'ArrowRight':
        destino = indice < ultimo ? indice + 1 : 0;
        break;
      case 'ArrowLeft':
        destino = indice > 0 ? indice - 1 : ultimo;
        break;
      case 'Home':
        destino = 0;
        break;
      case 'End':
        destino = ultimo;
        break;
    }
    if (destino === undefined) return;
    evento.preventDefault();
    botoes[destino]?.nativeElement.focus();
  }
}
