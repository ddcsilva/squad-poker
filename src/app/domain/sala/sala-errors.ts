import { ErroAmigavel } from '@core/erros/erro-amigavel';

export class SalaNaoEncontradaError extends ErroAmigavel {
  override name = 'SalaNaoEncontradaError';

  constructor() {
    super('Nenhuma sala com esse código. Confira o código ou peça um novo convite.');
  }
}

export class SalaEncerradaError extends ErroAmigavel {
  override name = 'SalaEncerradaError';

  constructor() {
    super('O moderador já encerrou esta sala.');
  }
}

export class OperacaoInvalidaError extends ErroAmigavel {
  override name = 'OperacaoInvalidaError';
}
