import { inject, Service } from '@angular/core';
import { ErroAmigavel } from '@core/erros/erro-amigavel';
import { AUTH } from '@core/firebase/firebase';
import { FirebaseError } from 'firebase/app';
import { signInAnonymously } from 'firebase/auth';

/** Identidade anônima da pessoa. O navegador guarda o login, então o uid se mantém entre visitas. */
@Service()
export class Sessao {
  private readonly auth = inject(AUTH);
  private login?: Promise<string>;

  /** Devolve o uid, criando o login anônimo na primeira visita. */
  identificar(): Promise<string> {
    return (this.login ??= this.entrar().finally(() => (this.login = undefined)));
  }

  private async entrar(): Promise<string> {
    await this.auth.authStateReady();
    if (this.auth.currentUser) return this.auth.currentUser.uid;
    try {
      return (await signInAnonymously(this.auth)).user.uid;
    } catch (erro) {
      throw traduzir(erro);
    }
  }
}

function traduzir(erro: unknown): unknown {
  if (!(erro instanceof FirebaseError)) return erro;
  switch (erro.code) {
    case 'auth/network-request-failed':
      return new ErroAmigavel('Sem resposta do servidor. Confira sua conexão e tente de novo.', { cause: erro });
    case 'auth/admin-restricted-operation':
    case 'auth/configuration-not-found':
    case 'auth/operation-not-allowed':
      console.error('Ative o provedor Anônimo em Authentication > Sign-in method, no console do Firebase.');
      return new ErroAmigavel('O acesso às salas está indisponível no momento.', { cause: erro });
    default:
      return erro;
  }
}
