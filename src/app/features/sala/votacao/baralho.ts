import { Component, input, output } from '@angular/core';
import { CARTAS, significadoDaCarta } from '@domain/sala/votacao';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';

@Component({
  selector: 'app-baralho',
  imports: [CartaPoker],
  templateUrl: './baralho.html',
  host: { class: 'block' },
})
export class Baralho {
  readonly escolhida = input<string>();
  readonly escolher = output<string>();

  protected readonly cartas = CARTAS.map(valor => ({ valor, significado: significadoDaCarta(valor) }));
}
