import { Service, signal } from '@angular/core';

export interface Aviso {
  id: number;
  texto: string;
  tipo: 'info' | 'erro';
  acao?: { rotulo: string; executar: () => void };
}

interface OpcoesAviso {
  tipo?: Aviso['tipo'];
  acao?: Aviso['acao'];
  /** Milissegundos na tela. Zero mantém o aviso até alguém fechar. */
  duracao?: number;
}

/** Mensagens curtas que aparecem sobre a tela e somem sozinhas. */
@Service()
export class Avisos {
  private readonly lista = signal<readonly Aviso[]>([]);
  private proximoId = 0;

  readonly visiveis = this.lista.asReadonly();

  mostrar(texto: string, { tipo = 'info', acao, duracao = tipo === 'erro' ? 8000 : 4000 }: OpcoesAviso = {}): void {
    const id = this.proximoId++;
    this.lista.update(avisos => [...avisos.filter(aviso => aviso.texto !== texto), { id, texto, tipo, acao }]);
    if (duracao) setTimeout(() => this.fechar(id), duracao);
  }

  fechar(id: number): void {
    this.lista.update(avisos => avisos.filter(aviso => aviso.id !== id));
  }
}
