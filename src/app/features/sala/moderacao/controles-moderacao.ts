import { Component, inject, linkedSignal } from '@angular/core';
import { emLista } from '@domain/sala/votacao';
import { Botao } from '@shared/ui/botao/botao';
import { Confirmacoes } from '@shared/ui/dialogo/confirmacoes';
import { Icone } from '@shared/ui/icone/icone';
import { SalaStore } from '../sala-store';
import { NovaRodada } from './nova-rodada';

@Component({
  selector: 'app-controles-moderacao',
  imports: [Botao, Icone, NovaRodada],
  templateUrl: './controles-moderacao.html',
})
export class ControlesModeracao {
  protected readonly store = inject(SalaStore);
  private readonly confirmacoes = inject(Confirmacoes);

  protected readonly criandoRodada = linkedSignal({
    source: () => this.store.sala()?.ciclo,
    computation: (): 'nova' | 'refinar' | undefined => undefined,
  });

  /** Votos faltando não travam a votação, mas o moderador confirma sabendo de quem são. */
  protected async revelar(): Promise<void> {
    const faltam = this.store.faltamVotar().map(({ nome }) => nome);
    const confirmou =
      !faltam.length ||
      (await this.confirmacoes.pedir({
        titulo: 'Revelar com votos faltando?',
        mensagem: `${emLista(faltam)} ainda não ${faltam.length === 1 ? 'votou' : 'votaram'}. Ao revelar, a votação termina.`,
        confirmar: 'Revelar votos',
      }));
    if (confirmou) await this.store.revelar();
  }

  protected async encerrar(): Promise<void> {
    const confirmou = await this.confirmacoes.pedir({
      titulo: 'Encerrar a sala?',
      mensagem: 'Ninguém mais poderá votar. O histórico continua disponível para quem tem o convite.',
      confirmar: 'Encerrar sala',
      perigo: true,
    });
    if (confirmou) await this.store.encerrar();
  }
}
