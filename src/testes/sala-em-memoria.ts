import { ApplicationRef, EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Sessao } from '@core/sessao/sessao';
import { SalaRepository } from '@domain/sala/sala-repository';
import { SalaRepositoryFake } from '@domain/sala/sala-repository.fake';
import { routes } from '../app/app.routes';

/** Abre o app em um endereço como a pessoa `uid`, com as salas guardadas em memória. */
export async function abrirApp(uid: string, url: string, repositorio = new SalaRepositoryFake()) {
  const providers: (Provider | EnvironmentProviders)[] = [
    provideRouter(routes, withComponentInputBinding()),
    { provide: SalaRepository, useValue: repositorio },
    { provide: Sessao, useValue: { identificar: async () => uid } },
  ];
  TestBed.configureTestingModule({ providers });

  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await estabilizar();
  return { repositorio, tela: new Tela(harness.fixture.nativeElement) };
}

/** Espera navegações, recursos encadeados e carregamentos sob demanda, que começam uns depois dos outros. */
export async function estabilizar(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await TestBed.inject(ApplicationRef).whenStable();
    await new Promise(resolver => setTimeout(resolver));
  }
}

/** Encontra elementos como a pessoa os reconhece: pelo rótulo ou pelo texto. */
export class Tela {
  constructor(private readonly raiz: HTMLElement) {}

  get texto(): string {
    return this.raiz.textContent!.replace(/\s+/g, ' ');
  }

  botao(nome: string): HTMLButtonElement {
    return this.exigir(this.botoes(nome)[0], `botão "${nome}"`);
  }

  botoes(nome: string): HTMLButtonElement[] {
    return [...this.raiz.querySelectorAll('button')].filter(
      botao => (botao.getAttribute('aria-label') ?? botao.textContent!.trim()) === nome
    );
  }

  campo(rotulo: string): HTMLInputElement {
    const label = [...this.raiz.querySelectorAll('label')].find(({ textContent }) => textContent!.includes(rotulo));
    return this.exigir(label?.control as HTMLInputElement | undefined, `campo "${rotulo}"`);
  }

  async clicar(nome: string): Promise<void> {
    this.botao(nome).click();
    await estabilizar();
  }

  async preencher(rotulo: string, valor: string): Promise<void> {
    const campo = this.campo(rotulo);
    campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    campo.dispatchEvent(new Event('change', { bubbles: true }));
    await estabilizar();
  }

  private exigir<T>(elemento: T | undefined, descricao: string): T {
    if (!elemento) throw new Error(`Não há ${descricao} na tela: ${this.texto}`);
    return elemento;
  }
}
