import { Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Conexao } from '@core/pwa/conexao';
import { normalizarCodigoSala } from '@domain/sala/codigo-sala';
import { Avisos } from '@shared/ui/avisos/avisos';
import { Botao } from '@shared/ui/botao/botao';
import { Icone } from '@shared/ui/icone/icone';
import { CabecalhoSala } from './cabecalho/cabecalho-sala';
import { Pausa } from './pausa/pausa';
import { SalaStore } from './sala-store';

/** Moldura da sala: cabeçalho, abas e a página aberta. */
@Component({
  selector: 'app-sala',
  host: { class: 'flex flex-1 flex-col' },
  imports: [Botao, CabecalhoSala, Icone, Pausa, RouterLink, RouterLinkActive, RouterOutlet],
  providers: [SalaStore],
  templateUrl: './sala.html',
})
export class Sala {
  readonly codigo = input.required<string>();

  protected readonly store = inject(SalaStore);
  protected readonly conexao = inject(Conexao);
  protected readonly paginas = [
    { rota: './', nome: 'Votação atual', icone: 'cartas', exata: true },
    // Continua marcada ao abrir uma rodada.
    { rota: 'historico', nome: 'Histórico', icone: 'historico', exata: false },
  ] as const;
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);

  constructor() {
    this.store.abrir(computed(() => normalizarCodigoSala(this.codigo())));

    // Quem não está na sala vai para a entrada, com o código já preenchido.
    effect(() => {
      const situacao = this.store.situacao();
      if (situacao !== 'fora' && situacao !== 'removido') return;
      if (situacao === 'removido') this.avisos.mostrar('O moderador removeu você da sala.');
      this.router.navigate(['/'], { queryParams: { sala: this.codigo() }, replaceUrl: true });
    });
  }
}
