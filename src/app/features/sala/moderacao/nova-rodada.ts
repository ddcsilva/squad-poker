import { Component, inject, input, output, signal, viewChild } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { mensagemDoErro } from '@core/erros/erro-amigavel';
import { limparTexto, validarDescricao } from '@domain/sala/validacao';
import { focarPrimeiroErro, validarTexto } from '@shared/formulario/formulario';
import { Botao } from '@shared/ui/botao/botao';
import { CampoTexto } from '@shared/ui/campo-texto/campo-texto';
import { Dialogo } from '@shared/ui/dialogo/dialogo';
import { SalaStore } from '../sala-store';

@Component({
  selector: 'app-nova-rodada',
  imports: [Botao, CampoTexto, Dialogo, FormField, FormRoot],
  templateUrl: './nova-rodada.html',
})
export class NovaRodada {
  private readonly store = inject(SalaStore);

  protected readonly anterior = this.store.sala();
  readonly refinar = input(false);
  readonly fechou = output<void>();

  private readonly dialogo = viewChild.required(Dialogo);
  /** Mostrada aqui dentro: um aviso comum ficaria atrás da janela. */
  protected readonly falha = signal('');

  protected readonly formulario = form(
    signal({ descricao: '' }),
    campos => validarTexto(campos.descricao, validarDescricao),
    { submission: { action: () => this.iniciar(), onInvalid: focarPrimeiroErro } }
  );

  private async iniciar(): Promise<undefined> {
    this.falha.set('');
    try {
      await this.store.iniciarRodada(
        limparTexto(this.formulario.descricao().value()),
        this.refinar(),
        this.anterior?.ciclo
      );
      this.dialogo().fechar();
    } catch (erro) {
      console.error(erro);
      this.falha.set(mensagemDoErro(erro));
    }
  }
}
