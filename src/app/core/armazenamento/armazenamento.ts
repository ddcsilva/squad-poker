import { DestroyRef, inject, Service } from '@angular/core';

const PREFIXO = 'squad-poker:';

/** Alguns navegadores bloqueiam o armazenamento. O app continua funcionando sem ele. */
@Service()
export class Armazenamento {
  private readonly exibidos = new Set<string>();

  jaExibidoNaAba(chave: string): boolean {
    if (this.exibidos.has(chave)) return true;
    try {
      return sessionStorage.getItem(PREFIXO + chave) === '1';
    } catch {
      return false;
    }
  }

  registrarExibicao(chave: string): void {
    this.exibidos.add(chave);
    try {
      sessionStorage.setItem(PREFIXO + chave, '1');
    } catch {
      // A marca em memória vale até a próxima recarga.
    }
  }

  ler(chave: string): string | undefined {
    try {
      return localStorage.getItem(PREFIXO + chave) ?? undefined;
    } catch {
      return undefined;
    }
  }

  gravar(chave: string, valor: string): void {
    try {
      localStorage.setItem(PREFIXO + chave, valor);
    } catch {
      // Sem armazenamento, a preferência só vale nesta visita.
    }
  }

  /** Avisa quando outra aba muda a preferência. Chamar em um contexto de injeção. */
  acompanharOutrasAbas(chave: string, aoMudar: (valor: string | undefined) => void): void {
    const sincronizar = ({ key, newValue }: StorageEvent) => {
      if (key === PREFIXO + chave) aoMudar(newValue ?? undefined);
    };
    window.addEventListener('storage', sincronizar);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', sincronizar));
  }

  remover(chave: string): void {
    try {
      localStorage.removeItem(PREFIXO + chave);
    } catch {
      // Ignora quando o navegador bloqueia o armazenamento.
    }
  }
}
