import { Component, input, output } from '@angular/core';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icone } from '@shared/ui/icone/icone';
import { ParticipanteNaSala } from '../sala-store';

@Component({
  selector: 'app-lista-participantes',
  imports: [Avatar, Icone],
  templateUrl: './lista-participantes.html',
  host: { class: 'block' },
})
export class ListaParticipantes {
  readonly participantes = input.required<ParticipanteNaSala[]>();
  readonly meuId = input<string>();
  /** Diz quem já votou, sem revelar o voto. */
  readonly mostrarVotos = input(true);
  readonly podeRemover = input(false);

  readonly remover = output<ParticipanteNaSala>();
}
