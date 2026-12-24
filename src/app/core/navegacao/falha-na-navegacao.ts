import { DOCUMENT, inject } from '@angular/core';
import { NavigationError } from '@angular/router';
import { Avisos } from '@shared/ui/avisos/avisos';

/**
 * O código de cada página é baixado ao abri-la. Sem este aviso, uma falha no download deixaria
 * a tela em branco ou parada. O roteador chama a função em um contexto de injeção.
 */
export function avisarFalhaNaNavegacao({ error, url }: NavigationError): void {
  const document = inject(DOCUMENT);
  console.error(error);
  inject(Avisos).mostrar('Não foi possível abrir a página. Confira sua conexão.', {
    tipo: 'erro',
    acao: { rotulo: 'Recarregar', executar: () => document.location.assign(url) },
    duracao: 0,
  });
}
