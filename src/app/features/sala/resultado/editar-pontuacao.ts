import { Component, inject, linkedSignal, signal } from '@angular/core';
import { lerPontuacao } from '@domain/sala/validacao';
import { Icone } from '@shared/ui/icone/icone';
import { SalaStore } from '../sala-store';

/** Pontuação final editável pelo moderador. Vazia, volta a valer a sugerida pelos votos. */
@Component({
  selector: 'app-editar-pontuacao',
  imports: [Icone],
  templateUrl: './editar-pontuacao.html',
  host: { class: 'block w-28 shrink-0' },
})
export class EditarPontuacao {
  private readonly store = inject(SalaStore);

  protected readonly texto = linkedSignal(() => this.store.pontuacao());
  protected readonly invalida = signal(false);

  protected async salvar(texto: string): Promise<void> {
    const pontuacao = lerPontuacao(texto);
    this.texto.set(texto);
    this.invalida.set(pontuacao === undefined);
    if (pontuacao === undefined) return;

    const salvou = await this.store.definirPontuacao(pontuacao);
    this.texto.set(salvou ? pontuacao || this.store.apuracao().sugestao : this.store.pontuacao());
  }
}
