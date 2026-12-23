import { Service, signal } from '@angular/core';

export interface Pergunta {
  titulo: string;
  mensagem: string;
  /** Rótulo do botão que confirma, com o verbo da ação. */
  confirmar: string;
  perigo?: boolean;
}

/** Pede confirmação antes de uma ação. A janela é exibida por `<app-confirmacao>`, na raiz do app. */
@Service()
export class Confirmacoes {
  private readonly aberta = signal<(Pergunta & { resolver: (sim: boolean) => void }) | undefined>(undefined);

  readonly pergunta = this.aberta.asReadonly();

  pedir(pergunta: Pergunta): Promise<boolean> {
    this.responder(false);
    return new Promise(resolver => this.aberta.set({ ...pergunta, resolver }));
  }

  responder(sim: boolean): void {
    this.aberta()?.resolver(sim);
    this.aberta.set(undefined);
  }
}
