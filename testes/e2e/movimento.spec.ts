import { expect, test } from './pessoas';

test('a primeira abertura visível do leque vale por toda a sessão da aba', async ({ pessoa }) => {
  const { page } = await pessoa('Ana', { viewport: { width: 390, height: 844 } });
  let cartasAnimadas = 0;
  await page.exposeFunction('registrarCarta', () => cartasAnimadas++);
  await page.addInitScript(() => {
    document.addEventListener('animationstart', evento => {
      if (evento.animationName !== 'abrir-leque') return;
      (window as Window & { registrarCarta?: () => void }).registrarCarta?.();
    });
  });
  await page.goto('/');
  await page.getByLabel('Seu nome').fill('Ana');
  await expect(page.locator('app-carta-poker').first()).toBeHidden();
  expect(cartasAnimadas).toBe(0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(() => cartasAnimadas).toBe(3);
  const entrar = page.getByRole('link', { name: 'Entrar em sala' });
  await entrar.click();
  await expect(entrar).toBeFocused();
  await expect(page.getByLabel('Seu nome')).toHaveValue('Ana');
  await page.getByRole('link', { name: 'Criar sala' }).click();
  await page.reload();
  await expect(page.locator('app-carta-poker').first()).toHaveCSS('animation-name', 'none');
  await page.getByLabel('Seu nome').fill('Ana');
  await page.getByLabel('O que o time vai estimar?').fill('Login');
  await page.getByRole('button', { name: 'Criar sala' }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await page.getByRole('button', { name: 'Sair e encerrar' }).click();
  await expect(page.locator('app-carta-poker').first()).toHaveCSS('animation-name', 'none');
  expect(cartasAnimadas).toBe(3);
});

test('trocar e retirar a carta durante a confirmação não deixa marcas da escolha anterior', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  await ana.criarSala();
  const marcas = ana.page.locator('app-baralho .marca-escolha');
  await ana.votar('5');
  await expect(ana.page.locator('.progresso-completo')).toHaveCSS('animation-name', 'destacar-barra');
  await ana.votar('8');
  await expect(marcas).toHaveCount(1);
  await expect(ana.carta('8').locator('.marca-escolha')).toHaveCSS('animation-name', 'marcar');
  await ana.clicar('8');
  await expect(ana.page.getByText('Escolha uma carta')).toBeVisible();
  await expect(ana.page.getByText('0 de 1 votaram', { exact: true })).toBeVisible();
  await expect(marcas).toHaveCount(0);
  await expect(ana.page.getByRole('button', { pressed: true })).toHaveCount(0);
  await ana.votar('5');
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await expect(ana.page.locator('.progresso-completo')).toHaveCount(0);
});

test('só a lista que estava aberta acompanha o giro, e o consenso destaca o selo mesmo sem pontuação', async ({
  pessoa,
}) => {
  const ana = await pessoa('Ana');
  const bruno = await pessoa('Bruno', { viewport: { width: 390, height: 844 }, hasTouch: true });
  await bruno.entrar(await ana.criarSala());
  await ana.votar('Preciso de uma pausa');
  await bruno.carta('Preciso de uma pausa').tap();
  await bruno.clicar('Pessoas (2)');
  await expect(bruno.participantes.getByRole('img')).toHaveCount(0);
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  const cartas = bruno.participantes.locator('app-carta-poker');
  await expect(cartas).toHaveCount(2);
  await expect(cartas.first()).toHaveCSS('animation-name', 'virar');
  await expect(cartas.last()).toHaveCSS('animation-delay', '0.035s');
  await expect(cartas.last()).toHaveCSS('animation-duration', '0.32s');
  await expect(ana.pontuacao).toHaveAccessibleDescription('Sem pontuação');
  const selo = ana.page.getByText('Consenso do time').locator('..');
  await expect.poll(() => selo.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('pulso-consenso');
  await ana.pontuacao.click();
  await ana.clicar('3', ana.dialogo);
  await ana.clicar('Salvar');
  await expect(bruno.page.getByText('3', { exact: true })).toBeVisible();

  await bruno.clicar('Fechar participantes');
  await bruno.clicar('Pessoas (2)');
  await expect(cartas.first()).toHaveCSS('animation-name', 'none');
  await bruno.page.setViewportSize({ width: 1280, height: 720 });
  await expect(bruno.dialogo).toBeHidden();
  await expect(cartas.first()).toHaveCSS('animation-name', 'none');
  await ana.abrirPagina('Histórico');
  await ana.abrirPagina('Votação atual');
  await expect(ana.participantes.locator('app-carta-poker').first()).toHaveCSS('animation-name', 'none');
  await expect(ana.page.locator('.barra-cresce')).toHaveCSS('animation-name', 'none');
});

test('o primeiro clique durante o retorno do baralho vale nos dois tipos de reinício', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  const { page } = ana;
  await ana.criarSala();
  await ana.votar('5');
  await page.evaluate(() => {
    document.addEventListener('animationstart', evento => {
      if (evento.animationName !== 'voltar-baralho') return;
      document.querySelector<HTMLButtonElement>('app-baralho button[aria-label="8"]')!.click();
    });
  });
  await ana.clicar('Revelar votos');
  await ana.clicar('Votar de novo');
  await expect(ana.carta('8')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
  await expect(page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  await expect(ana.pontuacao).toHaveAccessibleDescription('8');
  await ana.clicar('Nova rodada');
  await page.getByLabel('O que o time vai estimar agora?').fill('Cadastro');
  await ana.clicar('Iniciar rodada');
  await expect(ana.carta('8')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible();
  await ana.abrirPagina('Histórico');
  await expect(page.getByRole('link', { name: /Login com Google/ })).toContainText('8');
});

test('com movimento reduzido as cartas ficam na posição final sem esperar pela animação', async ({ pessoa }) => {
  const ana = await pessoa('Ana', { reducedMotion: 'reduce' });
  const { page } = ana;
  await page.goto('/');
  await expect(page.locator('app-carta-poker').first()).toHaveCSS('animation-name', 'none');
  await ana.criarSala();
  await ana.votar('8');
  await expect(ana.carta('8').locator('app-carta-poker')).toHaveCSS('translate', 'none');
  await expect(ana.carta('8').locator('path')).toHaveCSS('animation-name', 'none');
  await ana.clicar('Revelar votos');
  const carta = ana.participantes.locator('app-carta-poker');
  await expect(carta).toHaveCSS('animation-name', 'none');
  expect(await carta.evaluate(el => getComputedStyle(el, '::after').opacity)).toBe('0');
  await expect(page.locator('.barra-cresce')).toHaveCSS('animation-name', 'none');
  await ana.clicar('Votar de novo');
  await expect(page.locator('app-baralho')).toHaveCSS('animation-name', 'none');
});
