import { inject, signal } from '@angular/core';
import { Avisos } from '@shared/ui/avisos/avisos';

/**
 * Gera um arquivo sob demanda, com o andamento para o botão e o aviso em caso de falha.
 * Chamar em um contexto de injeção.
 */
export function prepararExportacao(gerar: () => Promise<void>, mensagemDeFalha: string) {
  const avisos = inject(Avisos);
  const exportando = signal(false);

  const exportar = async (): Promise<void> => {
    exportando.set(true);
    try {
      await gerar();
    } catch (erro) {
      console.error(erro);
      avisos.mostrar(mensagemDeFalha, { tipo: 'erro' });
    } finally {
      exportando.set(false);
    }
  };
  return { exportando: exportando.asReadonly(), exportar };
}
