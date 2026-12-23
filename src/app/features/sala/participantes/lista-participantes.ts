import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { StatusSala } from '@domain/sala/sala.model';
import { Avatar } from '@shared/ui/avatar/avatar';
import { CartaPoker } from '@shared/ui/carta-poker/carta-poker';
import { Icone } from '@shared/ui/icone/icone';
import { ParticipanteNaSala } from '../sala-store';

@Component({
  selector: 'app-lista-participantes',
  imports: [Avatar, CartaPoker, Icone],
  templateUrl: './lista-participantes.html',
  host: { class: 'block', '[attr.data-revelando]': "revelando() ? '' : null" },
})
export class ListaParticipantes {
  readonly participantes = input.required<ParticipanteNaSala[]>();
  readonly meuId = input<string>();
  readonly status = input.required<StatusSala>();
  readonly noPainel = input(false);
  readonly podeRemover = input(false);

  readonly remover = output<ParticipanteNaSala>();

  /** Uma lista recém-aberta, inclusive após redimensionar a tela, já nasce com as cartas de frente. */
  protected readonly revelando = linkedSignal<StatusSala, boolean>({
    source: this.status,
    computation: (status, anterior) => status === 'revelada' && anterior?.source === 'votando',
  });

  protected readonly atrasos = computed(() => {
    const cartas = this.participantes().filter(pessoa => pessoa.voto);
    // O último giro de 320 ms começa até 175 ms depois do primeiro.
    const intervalo = Math.min(35, 175 / Math.max(1, cartas.length - 1));
    return new Map(cartas.map(({ id }, i) => [id, Math.round(i * intervalo) + 'ms']));
  });
}
