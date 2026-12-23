import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { lerPontuacao, validarDescricao } from '@domain/sala/validacao';
import { CARTAS } from '@domain/sala/votacao';
import { Avisos } from '@shared/ui/avisos/avisos';
import { AbasSala } from './cabecalho/abas-sala';
import { CabecalhoSala } from './cabecalho/cabecalho-sala';
import { Historico } from './historico/historico';
import { PainelModeracao } from './moderacao/painel-moderacao';
import { ListaParticipantes } from './participantes/lista-participantes';
import { RemoverParticipante } from './participantes/remover-participante';
import { ResultadoVotacao } from './resultado/resultado-votacao';
import { SalaCarregamento } from './sala-carregamento';
import { SalaEncerrada } from './sala-encerrada';
import { SalaStore } from './sala-store';
import { Baralho } from './votacao/baralho';
import { StatusVotacao } from './votacao/status-votacao';

@Component({
  selector: 'app-sala',
  imports: [
    AbasSala,
    Baralho,
    CabecalhoSala,
    Historico,
    ListaParticipantes,
    PainelModeracao,
    RemoverParticipante,
    ResultadoVotacao,
    SalaCarregamento,
    SalaEncerrada,
    StatusVotacao,
  ],
  providers: [SalaStore],
  templateUrl: './sala.html',
})
export class Sala {
  readonly codigo = input.required<string>();

  protected readonly store = inject(SalaStore);
  protected readonly router = inject(Router);
  private readonly avisos = inject(Avisos);

  protected readonly cartas = [...CARTAS];
  protected readonly mostrandoHistorico = signal(false);
  protected readonly numeroDaRodada = signal<number | undefined>(undefined);
  protected readonly rodadaAberta = computed(() =>
    this.store.rodadas().find(({ numero }) => numero === this.numeroDaRodada())
  );
  protected readonly descricaoNovaRodada = signal('');
  protected readonly participanteParaRemover = signal<string | undefined>(undefined);
  protected readonly copiado = signal(false);

  constructor() {
    this.store.abrir(this.codigo);

    effect(() => {
      const situacao = this.store.situacao();
      if (situacao !== 'fora' && situacao !== 'removido') return;
      untracked(() => {
        if (situacao === 'removido') this.avisos.mostrar('O moderador removeu você da sala.');
        this.router.navigate(['/'], { queryParams: { sala: this.codigo() }, replaceUrl: true });
      });
    });
  }

  protected mostrarHistorico(mostrar: boolean): void {
    this.numeroDaRodada.set(undefined);
    this.mostrandoHistorico.set(mostrar);
  }

  protected copiarCodigo(): void {
    this.copiado.set(true);
    setTimeout(() => this.copiado.set(false), 1500);
  }

  protected definirPontuacao(texto: string): void {
    const pontuacao = lerPontuacao(texto);
    if (pontuacao !== undefined) this.store.definirPontuacao(pontuacao);
    else this.avisos.mostrar('Use um número de 0 a 100 ou uma carta do baralho.', { tipo: 'erro' });
  }

  protected async iniciarRodada(): Promise<void> {
    const erro = validarDescricao(this.descricaoNovaRodada());
    if (erro) this.avisos.mostrar(erro, { tipo: 'erro' });
    else if (await this.store.iniciarRodada(this.descricaoNovaRodada().trim())) this.descricaoNovaRodada.set('');
  }

  protected async removerParticipante(): Promise<void> {
    await this.store.removerParticipante(this.participanteParaRemover()!);
    this.participanteParaRemover.set(undefined);
  }

  protected async sair(): Promise<void> {
    if (await this.store.sair()) await this.router.navigate(['/']);
  }
}
