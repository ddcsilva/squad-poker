/** Erro com mensagem pronta para mostrar à pessoa. */
export class SalaError extends Error {
  override name = 'SalaError';
}

export class SalaNaoEncontradaError extends SalaError {
  override name = 'SalaNaoEncontradaError';

  constructor() {
    super('Nenhuma sala com esse código. Confira o código ou peça um novo convite.');
  }
}

export class SalaEncerradaError extends SalaError {
  override name = 'SalaEncerradaError';

  constructor() {
    super('Esta sala já foi encerrada pelo moderador.');
  }
}

export class OperacaoInvalidaError extends SalaError {
  override name = 'OperacaoInvalidaError';
}

const MENSAGEM_PADRAO = 'Algo deu errado. Tente de novo.';

export function mensagemDoErro(erro: unknown): string {
  return erro instanceof SalaError ? erro.message : MENSAGEM_PADRAO;
}
