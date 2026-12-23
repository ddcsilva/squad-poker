import AxeBuilder from '@axe-core/playwright';
import { Locator, Page } from '@playwright/test';
import { expect, test } from './pessoas';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`nenhuma tela tem violações apontadas pelo axe (${colorScheme})`, async ({ pessoa }) => {
    // Sem animações, para o axe não medir contraste no meio de uma transição.
    const opcoes = { colorScheme, reducedMotion: 'reduce' } as const;
    const [ana, bruno] = await Promise.all([pessoa('Ana', opcoes), pessoa('Bruno', opcoes)]);
    const { page } = ana;

    await page.goto('/');
    await ana.clicar('Criar sala');
    await expect(page.getByLabel('Seu nome')).toHaveAttribute('aria-invalid', 'true');
    await conferir(page, 'entrada com erros');
    await page.getByRole('link', { name: 'Entrar em sala' }).click();
    await conferir(page, 'entrar em sala');

    await bruno.entrar(await ana.criarSala());
    await ana.votar('5');
    await conferir(page, 'votação');
    await ana.clicar('Revelar votos');
    await expect(ana.dialogo).toBeVisible();
    await conferir(page, 'confirmação');
    await ana.clicar('Revelar votos', ana.dialogo);
    await expect(page.getByText('Só uma pessoa votou', { exact: false }).last()).toBeVisible();
    await conferir(page, 'resultado do moderador');
    await expect(bruno.page.getByText('Pontuação final')).toBeVisible();
    await conferir(bruno.page, 'resultado de participante');

    await ana.clicar('Nova rodada');
    await conferir(page, 'nova rodada');
    await page.getByLabel('O que o time vai estimar agora?').fill('Recuperar senha');
    await ana.clicar('Iniciar rodada');
    await expect(page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible();
    await ana.abrirPagina('Histórico');
    await page.getByRole('link', { name: /Login com Google/ }).waitFor();
    await conferir(page, 'histórico');
    await page.getByRole('link', { name: /Login com Google/ }).click();
    await expect(page.getByRole('button', { name: 'Exportar imagem' })).toBeVisible();
    await conferir(page, 'rodada concluída');

    await ana.abrirPagina('Votação atual');
    await ana.clicar('Copiar convite');
    await conferir(page, 'aviso');
    await ana.clicar('Encerrar sala');
    await ana.clicar('Encerrar sala', ana.dialogo);
    await expect(bruno.page.getByRole('heading', { name: 'Sala encerrada' })).toBeVisible();
    await conferir(bruno.page, 'sala encerrada');
    await bruno.page.goto('/sala/ABCD2345');
    await expect(bruno.page.getByRole('heading', { name: 'Nenhuma sala com esse código' })).toBeVisible();
    await conferir(bruno.page, 'sala inexistente');
  });
}

test('dá para moderar uma rodada inteira só com o teclado', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  const { page } = ana;
  const botao = (nome: string) => page.getByRole('button', { name: nome, exact: true });

  await page.goto('/');
  await levarFoco(page, page.getByLabel('Seu nome'));
  await page.keyboard.type('Ana');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('O que o time vai estimar?')).toBeFocused();
  await page.keyboard.type('Login');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('main')).toBeFocused();
  await levarFoco(page, ana.carta('5'));
  await page.keyboard.press('Space');
  await expect(page.getByText('Seu voto: 5')).toBeVisible();
  await levarFoco(page, botao('Revelar votos'));
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { name: 'Resultado da rodada 1' })).toBeFocused();
  await levarFoco(page, ana.pontuacao);
  await page.keyboard.type('8');
  await levarFoco(page, botao('Nova rodada'));
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('O que o time vai estimar agora?')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(botao('Nova rodada')).toBeFocused();

  await levarFoco(page, botao('Encerrar sala'));
  await page.keyboard.press('Enter');
  await levarFoco(page, ana.dialogo.getByRole('button', { name: 'Encerrar sala' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Sala encerrada' })).toBeFocused();
});

test('o tema escolhido vale na hora e nas próximas visitas', async ({ pessoa }) => {
  const { page } = await pessoa('Ana', { colorScheme: 'light' });
  await page.goto('/');
  const fundo = page.locator('body');
  await expect(fundo).toHaveCSS('background-color', 'rgb(245, 246, 251)');

  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await expect(fundo).toHaveCSS('background-color', 'rgb(17, 20, 42)');
  await page.reload();
  await expect(fundo).toHaveCSS('background-color', 'rgb(17, 20, 42)');
  await expect(page.getByRole('button', { name: 'Usar tema claro' })).toBeVisible();
});

test('nada fica cortado em uma tela de 320 px', async ({ pessoa }) => {
  const ana = await pessoa('Ana Beatriz de Albuquerque Cavalcanti', { viewport: { width: 320, height: 640 } });
  await ana.criarSala('Recuperar a senha por e-mail ou SMS quando a pessoa troca de telefone');
  await ana.votar('13');
  expect(await foraDaTela(ana.page)).toEqual([]);

  await ana.clicar('Revelar votos');
  await expect(ana.pontuacao).toHaveValue('13');
  expect(await foraDaTela(ana.page)).toEqual([]);
});

async function conferir(page: Page, tela: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const resumo = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
  expect(resumo, tela).toEqual([]);
}

async function levarFoco(page: Page, alvo: Locator): Promise<void> {
  await alvo.waitFor();
  for (let i = 0; i < 40; i++) {
    if (await alvo.evaluate(elemento => elemento === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(alvo).toBeFocused();
}

/** Elementos que passam das laterais. Textos abreviados com reticências não contam. */
function foraDaTela(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const largura = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter(elemento => {
        const { left, right, width, height } = elemento.getBoundingClientRect();
        return width > 1 && height > 1 && (left < -1 || right > largura + 1) && !elemento.closest('.truncate');
      })
      .map(elemento => elemento.outerHTML.slice(0, 80));
  });
}
