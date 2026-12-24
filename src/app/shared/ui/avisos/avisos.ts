import { DestroyRef, DOCUMENT, inject, Service, signal } from '@angular/core';

export interface Aviso {
  id: number;
  texto: string;
  tipo: 'info' | 'sucesso' | 'erro';
  acao?: { rotulo: string; executar: () => void };
}

interface OpcoesAviso {
  tipo?: Aviso['tipo'];
  acao?: Aviso['acao'];
  /** Milissegundos na tela. Zero mantém o aviso até alguém fechar. */
  duracao?: number;
}

interface Temporizador {
  timer?: ReturnType<typeof setTimeout>;
  restante: number;
  iniciadoEm: number;
}

/** Mensagens curtas que aparecem sobre a tela e somem sozinhas. */
@Service()
export class Avisos {
  private readonly document = inject(DOCUMENT);
  private readonly lista = signal<readonly Aviso[]>([]);
  private readonly temporizadores = new Map<number, Temporizador>();
  private proximoId = 0;

  readonly visiveis = this.lista.asReadonly();

  constructor() {
    // Quem está em outra aba só lê o aviso quando volta.
    const acompanharVisibilidade = () => {
      for (const id of this.temporizadores.keys()) {
        if (this.document.hidden) this.pausar(id);
        else this.retomar(id);
      }
    };
    this.document.addEventListener('visibilitychange', acompanharVisibilidade);

    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', acompanharVisibilidade);
      for (const registro of this.temporizadores.values()) clearTimeout(registro.timer);
      this.temporizadores.clear();
    });
  }

  mostrar(texto: string, { tipo = 'info', acao, duracao = tipo === 'erro' ? 8000 : 4000 }: OpcoesAviso = {}): void {
    const id = this.proximoId++;
    this.lista.update(avisos => {
      for (const aviso of avisos) {
        if (aviso.texto === texto) this.cancelarTimer(aviso.id);
      }
      return [...avisos.filter(aviso => aviso.texto !== texto), { id, texto, tipo, acao }];
    });
    if (duracao > 0) this.agendar(id, duracao);
  }

  pausar(id: number): void {
    const registro = this.temporizadores.get(id);
    if (!registro?.timer) return;
    clearTimeout(registro.timer);
    registro.timer = undefined;
    registro.restante = Math.max(0, registro.restante - (Date.now() - registro.iniciadoEm));
  }

  retomar(id: number): void {
    const registro = this.temporizadores.get(id);
    if (!registro || registro.timer) return;
    this.agendar(id, registro.restante);
  }

  fechar(id: number): void {
    this.cancelarTimer(id);
    this.lista.update(avisos => avisos.filter(aviso => aviso.id !== id));
  }

  private agendar(id: number, duracao: number): void {
    const timer = this.document.hidden ? undefined : setTimeout(() => this.fechar(id), duracao);
    this.temporizadores.set(id, { timer, restante: duracao, iniciadoEm: Date.now() });
  }

  private cancelarTimer(id: number): void {
    const registro = this.temporizadores.get(id);
    if (!registro) return;
    clearTimeout(registro.timer);
    this.temporizadores.delete(id);
  }
}
