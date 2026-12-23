import { inject, Service } from '@angular/core';
import { Sessao } from '@core/sessao/sessao';
import { gerarCodigoSala } from '@domain/sala/codigo-sala';
import { SalaRepository } from '@domain/sala/sala-repository';
import { TipoParticipacao } from '@domain/sala/sala.model';

interface Pessoa {
  nome: string;
  tipo: TipoParticipacao;
}

/** Cria e entra em salas. Fica fora do componente para o SDK do Firebase ser baixado depois da tela aparecer. */
@Service()
export class AcessoSala {
  private readonly sessao = inject(Sessao);
  private readonly salas = inject(SalaRepository);

  /** Devolve o código da sala criada. */
  async criar(pessoa: Pessoa, descricao: string): Promise<string> {
    const id = await this.sessao.identificar();
    const codigo = gerarCodigoSala();
    await this.salas.criar(codigo, descricao, { ...pessoa, id });
    return codigo;
  }

  async entrar(pessoa: Pessoa, codigo: string): Promise<void> {
    const id = await this.sessao.identificar();
    await this.salas.entrar(codigo, { ...pessoa, id });
  }
}
