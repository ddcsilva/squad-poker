import { test as base, BrowserContext, BrowserContextOptions, expect, Locator, Page } from '@playwright/test';

/** Alguém usando o app no próprio navegador. */
export class Pessoa {
  readonly controles: Locator;
  readonly dialogo: Locator;
  readonly participantes: Locator;
  readonly pontuacao: Locator;

  constructor(
    readonly nome: string,
    readonly page: Page
  ) {
    this.controles = page.getByRole('group', { name: 'Controles do moderador' });
    this.dialogo = page.getByRole('dialog');
    this.participantes = page.getByRole('region', { name: 'Participantes' }).getByRole('listitem');
    this.pontuacao = page.getByRole('button', { name: 'Editar pontuação final' });
  }

  /** Devolve o código da sala. */
  async criarSala(descricao = 'Login com Google'): Promise<string> {
    await this.page.goto('/');
    await this.page.getByLabel('Seu nome').fill(this.nome);
    await this.page.getByLabel('O que o time vai estimar?').fill(descricao);
    await this.clicar('Criar sala');
    await expect(this.page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
    return this.page.url().split('/sala/')[1];
  }

  async entrar(codigo: string, tipo: 'Participante' | 'Espectador' = 'Participante'): Promise<void> {
    await this.page.goto(`/sala/${codigo}`);
    await this.page.getByLabel('Seu nome').fill(this.nome);
    await this.page.getByText(tipo, { exact: true }).click();
    await this.clicar('Entrar na sala');
    const meuNome = this.participantes.filter({ hasText: '(você)' }).filter({ hasText: this.nome });
    const abrirPainel = this.page.getByRole('button', { name: /^Pessoas \(/ });
    const pausa = this.page.getByRole('dialog', { name: 'Pausa para o café' });
    await expect(meuNome.or(abrirPainel).or(pausa).first()).toBeVisible();
  }

  carta(nome: string): Locator {
    return this.page.getByRole('group', { name: 'Escolha seu voto' }).getByRole('button', { name: nome, exact: true });
  }

  async votar(nome: string): Promise<void> {
    await this.carta(nome).click();
    await expect(this.carta(nome)).toHaveAttribute('aria-pressed', 'true');
  }

  /** Aciona um botão pelo rótulo exato, dentro da janela quando há uma aberta. */
  async clicar(rotulo: string, dentroDe: Page | Locator = this.page): Promise<void> {
    await dentroDe.getByRole('button', { name: rotulo, exact: true }).click();
  }

  async abrirPagina(nome: 'Votação atual' | 'Histórico'): Promise<void> {
    await this.page.getByRole('link', { name: nome }).click();
  }
}

interface Fixtures {
  /** Abre um navegador novo para a pessoa. */
  pessoa: (nome: string, opcoes?: BrowserContextOptions) => Promise<Pessoa>;
  /** Para testes que provocam falhas de rede. Nos outros, um erro no console reprova o teste. */
  toleraErros: boolean | RegExp;
}

export const test = base.extend<Fixtures>({
  toleraErros: [false, { option: true }],
  pessoa: async ({ browser, toleraErros }, use) => {
    const contextos: BrowserContext[] = [];
    const erros: string[] = [];

    await use(async (nome, opcoes) => {
      const contexto = await browser.newContext(opcoes);
      contextos.push(contexto);
      const page = await contexto.newPage();
      page.on('pageerror', erro => erros.push(`${nome}: ${erro.message}`));
      page.on('console', mensagem => {
        if (mensagem.type() === 'error') erros.push(`${nome}: ${mensagem.text()} (${mensagem.location().url})`);
      });
      return new Pessoa(nome, page);
    });

    // Antes de fechar os navegadores: depois disso o Playwright já teria descartado a gravação do teste.
    if (toleraErros !== true) {
      const inesperados = toleraErros ? erros.filter(erro => !toleraErros.test(erro)) : erros;
      expect.soft(inesperados, 'erros no console').toEqual([]);
    }
    await Promise.all(contextos.map(contexto => contexto.close()));
  },
});

export { expect };
