import { Page } from '@playwright/test';
import { expect, test } from './pessoas';

test.use({ toleraErros: true });

test('o voto dado sem internet chega quando a conexão volta', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno', { viewport: { width: 390, height: 844 } })]);
  await bruno.entrar(await ana.criarSala());

  await bruno.page.context().setOffline(true);
  await expect(bruno.page.getByText('Sem conexão com a internet.')).toBeVisible();
  await bruno.votar('8');
  await expect(bruno.page.getByText('Será enviado quando a internet voltar.')).toBeVisible();
  await expect(bruno.page.getByRole('button', { name: 'Pessoas (2)' })).toBeInViewport({ ratio: 1 });
  await expect(ana.page.getByText('0 de 2 votaram', { exact: true })).toBeVisible();

  await bruno.page.context().setOffline(false);
  await expect(ana.page.getByText('1 de 2 votaram', { exact: true })).toBeVisible({ timeout: 20_000 });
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
