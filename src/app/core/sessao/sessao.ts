import { inject, Service } from '@angular/core';
import { AUTH } from '@core/firebase/firebase';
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
    const usuario = this.auth.currentUser ?? (await signInAnonymously(this.auth)).user;
    return usuario.uid;
  }
}
