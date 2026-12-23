import { Component, computed, inject, signal } from '@angular/core';
import { lerPontuacao } from '@domain/sala/validacao';
import { Icone } from '@shared/ui/icone/icone';
import { SalaStore } from '../sala-store';

/** Pontuação final editável pelo moderador. Vazia, volta a valer a sugerida pelos votos. */
@Component({
  selector: 'app-editar-pontuacao',
  imports: [Icone],
  templateUrl: './editar-pontuacao.html',
  host: { class: 'block' },
})
export class EditarPontuacao {
  private readonly store = inject(SalaStore);

  private readonly edicao = signal<string | undefined>(undefined);
  protected readonly texto = computed(() => this.edicao() ?? this.store.pontuacao());
  private revisao = 0;
  protected readonly invalida = signal(false);

  protected digitar(texto: string): void {
    this.revisao++;
    this.edicao.set(texto);
    if (this.invalida()) this.invalida.set(false);
  }

  protected async salvar(texto: string): Promise<void> {
    const pontuacao = lerPontuacao(texto);
    this.digitar(texto);
    this.invalida.set(pontuacao === undefined);
    if (pontuacao === undefined) return;

    // Uma confirmação atrasada não deve substituir o que já está sendo digitado.
    const revisao = this.revisao;
    await this.store.definirPontuacao(pontuacao);
    if (this.revisao === revisao) this.edicao.set(undefined);
  }
}
