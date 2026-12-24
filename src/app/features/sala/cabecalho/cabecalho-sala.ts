import { Component, computed, DestroyRef, DOCUMENT, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BotaoTema } from '@core/tema/botao-tema';
import { formatarCodigoSala } from '@domain/sala/codigo-sala';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Avisos } from '@shared/ui/avisos/avisos';
import { Botao } from '@shared/ui/botao/botao';
import { Confirmacoes } from '@shared/ui/dialogo/confirmacoes';
import { Icone } from '@shared/ui/icone/icone';
import { SalaStore } from '../sala-store';

@Component({
  selector: 'app-cabecalho-sala',
  imports: [Avatar, Botao, BotaoTema, Icone],
  templateUrl: './cabecalho-sala.html',
})
export class CabecalhoSala {
  protected readonly store = inject(SalaStore);
  private readonly avisos = inject(Avisos);
  private readonly confirmacoes = inject(Confirmacoes);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);

  protected readonly codigo = computed(() => formatarCodigoSala(this.store.sala()?.codigo ?? ''));
  protected readonly encerrada = computed(() => this.store.sala()?.status === 'encerrada');
  protected readonly copiado = signal(false);
  private timerCopiado?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timerCopiado));
  }

  protected async copiarConvite(): Promise<void> {
    const link = new URL(`sala/${this.codigo()}`, this.document.baseURI).href;
    try {
      await navigator.clipboard.writeText(link);
      this.copiado.set(true);
      clearTimeout(this.timerCopiado);
      this.timerCopiado = setTimeout(() => this.copiado.set(false), 2000);
      this.avisos.mostrar(
        this.encerrada()
          ? 'Link da sala copiado. O histórico continua disponível.'
          : 'Convite copiado. Envie o link para o time.',
        { tipo: 'sucesso' }
      );
    } catch {
      this.avisos.mostrar(`O navegador não deixou copiar. O convite é ${link}`, { duracao: 0 });
    }
  }

  protected async sair(): Promise<void> {
    if ((await this.confirmarSaida()) && (await this.store.sair())) await this.router.navigate(['/']);
  }

  private confirmarSaida(): Promise<boolean> | boolean {
    const eu = this.store.eu();
    if (!eu || this.encerrada()) return true;
    return this.confirmacoes.pedir(
      this.store.souDono()
        ? {
            titulo: 'Sair e encerrar a sala?',
            mensagem: 'Você modera esta sala. Quando você sai, ela é encerrada para todos.',
            confirmar: 'Sair e encerrar',
            perigo: true,
          }
        : {
            titulo: 'Sair da sala?',
            mensagem: `${eu.tipo === 'participante' ? 'Seu voto nesta rodada deixa de contar. ' : ''}Você pode voltar com o mesmo convite.`,
            confirmar: 'Sair',
          }
    );
  }
}
