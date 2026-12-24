import { Page } from '@playwright/test';
import { expect, test } from './pessoas';

test('o endereço de uma sala abre o app, mas um arquivo que não existe responde 404', async ({ request }) => {
  const sala = await request.get('/sala/K7QM-2XPD/historico');
  expect(sala.status()).toBe(200);
  expect(await sala.text()).toContain('<app-root>');

  // Com 200 e o HTML do app, o service worker não percebe que a versão aberta deixou de existir.
  for (const arquivo of ['/chunk-AAAAAAAA.js', '/media/fonte-AAAAAAAA.woff2', '/robots.txt']) {
    expect((await request.get(arquivo)).status(), arquivo).toBe(404);
  }
});

test.describe('na primeira visita, com a rede instável', () => {
  // O service worker já teria os arquivos guardados, e o Playwright não intercepta o que passa por ele.
  const PRIMEIRA_VISITA = { serviceWorkers: 'block' } as const;
  const ARQUIVOS = '**/chunk-*.js';
  test.use({ toleraErros: true });

  test('quem abre um convite entende a falha e consegue recarregar', async ({ pessoa }) => {
    const codigo = await (await pessoa('Ana')).criarSala();
    const { page } = await pessoa('Bruno', PRIMEIRA_VISITA);
    await page.route(ARQUIVOS, rota => (page.url().includes('/sala/') ? rota.abort() : rota.continue()));
    await page.goto(`/sala/${codigo}`);
    const recarregar = page.getByRole('button', { name: 'Recarregar' });
    await expect(recarregar).toBeVisible();

    await page.unroute(ARQUIVOS);
    await recarregar.click();
    await expect(page.getByLabel('Código da sala')).toHaveValue(`${codigo.slice(0, 4)}-${codigo.slice(-4)}`);
  });

  test('quem acabou de criar uma sala chega a ela sem criar outra', async ({ pessoa }) => {
    const { page } = await pessoa('Ana', PRIMEIRA_VISITA);
    await preencherSala(page);
    await page.waitForLoadState('networkidle');

    // A página da sala é o primeiro arquivo pedido depois do envio.
    await page.route(ARQUIVOS, rota => rota.abort());
    await page.getByRole('button', { name: 'Criar sala' }).click();
    const recarregar = page.getByRole('button', { name: 'Recarregar' });
    await expect(recarregar).toBeVisible();
    await expect(page.getByText('Algo deu errado')).toHaveCount(0);

    await page.unroute(ARQUIVOS);
    await recarregar.click();
    await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
  });

  test('uma falha antes do envio não impede de criar a sala depois', async ({ pessoa }) => {
    const { page } = await pessoa('Ana', PRIMEIRA_VISITA);
    await adiarPreCarregamento(page);
    await preencherSala(page);
    await page.route(ARQUIVOS, rota => rota.abort());
    await page.getByRole('button', { name: 'Criar sala' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    await page.unroute(ARQUIVOS);
    await page.getByRole('button', { name: 'Criar sala' }).click();
    await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
  });

  test('trocar de aba enquanto o envio começa não muda o que foi pedido', async ({ pessoa }) => {
    const { page } = await pessoa('Ana', PRIMEIRA_VISITA);
    await adiarPreCarregamento(page);
    await preencherSala(page);

    let liberar!: () => void;
    const espera = new Promise<void>(resolver => (liberar = resolver));
    await page.route(ARQUIVOS, async rota => {
      await espera;
      await rota.continue();
    });
    const pedido = page.waitForRequest(ARQUIVOS);
    await page.getByRole('button', { name: 'Criar sala' }).click();
    await pedido;
    await page.getByRole('link', { name: 'Entrar em sala' }).click();
    await expect(page.getByLabel('Código da sala')).toBeVisible();
    liberar();
    await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
  });
});

async function preencherSala(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Seu nome').fill('Ana');
  await page.getByLabel('O que o time vai estimar?').fill('Login');
}

/** Sem o momento ocioso, o código que fala com o Firebase só é baixado no envio. */
async function adiarPreCarregamento(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.requestIdleCallback = () => 0;
  });
}
