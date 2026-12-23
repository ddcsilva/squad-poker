import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { mensagemDoErro } from '@core/erros/erro-amigavel';
import { Sala } from '@domain/sala/sala.model';
import { lerPontuacao, LIMITES } from '@domain/sala/validacao';
import { CARTAS, descreverApuracao, significadoDaCarta } from '@domain/sala/votacao';
import { Botao } from '@shared/ui/botao/botao';
import { ValorCarta } from '@shared/ui/carta-poker/valor-carta';
import { Dialogo } from '@shared/ui/dialogo/dialogo';
import { Icone } from '@shared/ui/icone/icone';
import { SalaStore } from '../sala-store';
import { PontuacaoFinal } from './pontuacao-final';

@Component({
  selector: 'app-editar-pontuacao',
  imports: [Botao, Dialogo, Icone, PontuacaoFinal, ValorCarta],
  templateUrl: './editar-pontuacao.html',
  host: { class: 'block' },
})
export class EditarPontuacao {
  protected readonly store = inject(SalaStore);
  private readonly dialogo = viewChild(Dialogo);
  protected readonly anterior = signal<Sala | undefined>(undefined);
  protected readonly texto = signal('');
  protected readonly motivo = signal('');
  protected readonly restaurando = signal(false);
  protected readonly falha = signal('');
  protected readonly limite = LIMITES.justificativa;
  protected readonly cartas = CARTAS.map(valor => ({ valor, nome: significadoDaCarta(valor) }));
  protected readonly sugestao = computed(() => this.store.apuracao().sugestao);
  protected readonly resumo = computed(() => descreverApuracao(this.store.apuracao()));
  protected readonly valor = computed(() => lerPontuacao(this.texto()));
  protected readonly foraDoBaralho = computed(() => !!this.valor() && !this.cartas.some(c => c.valor === this.valor()));
  protected readonly automatico = computed(
    () => this.restaurando() || (!!this.valor() && this.valor() === this.sugestao())
  );
  protected readonly erro = signal('');

  protected abrir(): void {
    if (this.store.ocupado()) return;
    this.anterior.set(this.store.sala());
    this.digitar(this.store.pontuacao());
    this.motivo.set(this.anterior()?.ajustePontuacao?.justificativa ?? '');
    this.falha.set('');
  }

  protected digitar(texto: string): void {
    this.texto.set(texto);
    this.restaurando.set(false);
    this.erro.set('');
  }

  protected restaurar(): void {
    this.digitar(this.sugestao());
    this.restaurando.set(true);
  }

  protected async salvar(evento: Event, entrada: HTMLInputElement): Promise<void> {
    evento.preventDefault();
    if (this.store.ocupado()) return;
    const valor = this.valor();
    if (!valor && !this.restaurando()) {
      this.erro.set(
        valor === undefined
          ? 'Use um número de 0 a 100 com até duas casas decimais ou uma carta.'
          : 'Informe uma pontuação ou restaure a sugestão.'
      );
      entrada.focus();
      return;
    }
    this.falha.set('');
    try {
      await this.store.definirPontuacao(this.automatico() ? '' : valor!, this.motivo(), this.anterior());
      this.dialogo()?.fechar();
    } catch (erro) {
      this.falha.set(mensagemDoErro(erro));
    }
  }
}
