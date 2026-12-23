/** Erro com mensagem pronta para mostrar à pessoa. */
export class ErroAmigavel extends Error {
  override name = 'ErroAmigavel';
}

export function mensagemDoErro(erro: unknown): string {
  return erro instanceof ErroAmigavel ? erro.message : 'Algo deu errado. Tente de novo.';
}
