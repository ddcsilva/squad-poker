import { Page } from '@playwright/test';
import { expect, test } from './pessoas';

test.use({ toleraErros: true });

test('o voto dado sem internet chega quando a conexão volta', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno', { viewport: { width: 390, height: 844 } })]);
  await bruno.entrar(await ana.criarSala());

  await bruno.page.context().setOffline(true);
  await expect(bruno.page.getByText('Sem conexão com a internet.')).toBeVisible();
  await bruno.carta('Preciso de uma pausa').click();
  await expect(bruno.page.getByText('Conecte-se à internet para pedir uma pausa.')).toBeVisible();
  await bruno.votar('8');
  await expect(bruno.page.getByText('Será enviado quando a internet voltar.')).toBeVisible();
  await expect(bruno.page.getByRole('button', { name: 'Pessoas (2)' })).toBeInViewport({ ratio: 1 });
  await expect(ana.page.getByText('0 de 2 votaram', { exact: true })).toBeVisible();

  await bruno.page.context().setOffline(false);
  await expect(ana.page.getByText('1 de 2 votaram', { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(ana.dialogo).toHaveCount(0);
});

test('ao reconectar depois de uma pausa encerrada, o participante recupera o voto', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  await bruno.entrar(await ana.criarSala());
  await bruno.votar('13');
  await bruno.carta('Preciso de uma pausa').click();
  await ana.clicar('10 min', ana.dialogo);
  await ana.clicar('Iniciar pausa');
  await expect(bruno.dialogo.getByRole('timer')).toBeVisible();
  await bruno.page.context().setOffline(true);
  await expect(bruno.dialogo).toContainText('Sem conexão. Tempo aproximado.');
  await ana.clicar('Encerrar pausa');
  await ana.clicar('Encerrar');
  await expect(ana.dialogo).toHaveCount(0);
  await bruno.page.context().setOffline(false);
  await expect(bruno.dialogo).toHaveCount(0, { timeout: 20_000 });
  await expect(bruno.carta('13')).toHaveAttribute('aria-pressed', 'true');
});

test('o moderador pode tentar salvar o mesmo ajuste depois de reconectar', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  await ana.criarSala();
  await ana.votar('13');
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  await ana.pontuacao.click();
  await ana.clicar('8', ana.dialogo);
  await ana.dialogo.getByLabel('Justificativa').fill('Reuso do login');
  await ana.page.context().setOffline(true);
  await ana.clicar('Salvar');
  await expect(ana.dialogo.getByRole('alert')).toContainText('sem internet');
  await expect(ana.dialogo.getByLabel('Justificativa')).toHaveValue('Reuso do login');
  await ana.page.context().setOffline(false);
  await ana.clicar('Salvar');
  await expect(ana.dialogo).toHaveCount(0);
  await expect(ana.pontuacao).toHaveAccessibleDescription('8');
  await expect(ana.page.getByText('Reuso do login')).toBeVisible();
});

test('o app abre sem internet depois da primeira visita', async ({ pessoa }) => {
  const { page } = await pessoa('Ana');
  await page.goto('/');
  await instalarCache(page);

  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByText('Sem conexão com a internet.')).toBeVisible();
  await page.getByLabel('Seu nome').fill('Ana');
  await page.getByLabel('O que o time vai estimar?').fill('Login');
  await page.getByRole('button', { name: 'Criar sala' }).click();
  await expect(page.getByText('Confira sua conexão e tente de novo.')).toBeVisible();
});

/** Espera o service worker guardar todos os arquivos do app. */
async function instalarCache(page: Page): Promise<void> {
  const contarFaltantes = () =>
    page.evaluate(async () => {
      const { assetGroups } = await (await fetch('/ngsw.json?ngsw-bypass')).json();
      const cache = (await caches.keys()).find(nome => nome.endsWith(':assets:app:cache'));
      const guardados = cache ? (await (await caches.open(cache)).keys()).length : 0;
      return assetGroups[0].urls.length - guardados;
    });
  await expect.poll(contarFaltantes, { message: 'arquivos fora do cache' }).toBe(0);
}
