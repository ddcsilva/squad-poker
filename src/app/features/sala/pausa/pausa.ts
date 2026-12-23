import { DatePipe } from '@angular/common';
import {
  afterRenderEffect,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { mensagemDoErro } from '@core/erros/erro-amigavel';
import { Conexao } from '@core/pwa/conexao';
import { DecisaoPausa, DuracaoPausa } from '@domain/sala/pausa';
import { recuperarFoco } from '@shared/foco/recuperar-foco';
import { Botao } from '@shared/ui/botao/botao';
import { Dialogo } from '@shared/ui/dialogo/dialogo';
import { Icone } from '@shared/ui/icone/icone';
import { SomPausa } from './som-pausa';
import { SalaStore } from '../sala-store';

@Component({
  selector: 'app-pausa',
  imports: [Botao, DatePipe, Dialogo, Icone],
  styleUrl: './pausa.css',
  templateUrl: './pausa.html',
})
export class Pausa {
  protected readonly som = inject(SomPausa);
  protected readonly store = inject(SalaStore);
  protected readonly conexao = inject(Conexao);
  protected readonly duracoes: readonly DuracaoPausa[] = [5, 10, 15];
  protected readonly pausaVisivel = computed(() => {
    const pausa = this.store.pausa();
    return pausa?.estado === 'pendente' && !this.store.souDono() ? undefined : pausa;
  });
  private readonly janela = viewChild.required<ElementRef<HTMLDialogElement>>('janela');
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  // A escolha sobrevive à contagem regressiva e à adesão de outras pessoas, só neste pedido.
  private readonly etapa = computed(() => {
    const pausa = this.pausaVisivel();
    const sala = this.store.sala();
    return pausa && sala && `${sala.codigo}/${sala.ciclo}/${pausa.tentativa}/${pausa.estado}`;
  });
  protected readonly minutos = linkedSignal({
    source: this.etapa,
    computation: (): DuracaoPausa | undefined => undefined,
  });
  protected readonly confirmando = linkedSignal({ source: this.etapa, computation: () => false });
  protected readonly falha = linkedSignal({ source: this.etapa, computation: () => '' });
  protected readonly tempo = computed(() => {
    const segundos = this.pausaVisivel()?.segundos ?? 0;
    return [Math.floor(segundos / 60), segundos % 60].map(n => String(n).padStart(2, '0')).join(':');
  });

  constructor() {
    const document = inject(DOCUMENT);
    // O foco acompanha a mudança de fase e permanece no lugar durante a contagem.
    afterRenderEffect(() => {
      const janela = this.janela().nativeElement;
      const titulo = this.titulo()?.nativeElement;
      if (titulo) {
        if (!janela.open) janela.showModal();
        titulo.focus({ preventScroll: true });
      } else if (janela.open) {
        janela.close();
        recuperarFoco(document);
      }
    });
  }

  protected async responder(tentativa: number, acao: DecisaoPausa | undefined): Promise<void> {
    if (acao === undefined || this.store.ocupado()) return;
    const etapa = this.etapa();
    this.falha.set('');
    try {
      if (acao === 'encerrar') await this.store.encerrarPausa(tentativa);
      else await this.store.decidirPausa(tentativa, acao);
    } catch (erro) {
      if (this.etapa() === etapa) this.falha.set(mensagemDoErro(erro));
    }
  }
}
