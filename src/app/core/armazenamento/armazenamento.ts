import { Service } from '@angular/core';

const PREFIXO = 'squad-poker:';

/** localStorage tolerante a falhas: alguns navegadores bloqueiam o acesso, e o app funciona sem ele. */
@Service()
export class Armazenamento {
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

  remover(chave: string): void {
    try {
      localStorage.removeItem(PREFIXO + chave);
    } catch {
      // Ignora quando o navegador bloqueia o armazenamento.
    }
  }
}
