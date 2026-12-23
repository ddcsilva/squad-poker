import { expect, test } from './pessoas';

test('o convite copiado leva à sala', async ({ pessoa }) => {
  const ana = await pessoa('Ana', { permissions: ['clipboard-read', 'clipboard-write'] });
  await ana.criarSala();
  await ana.clicar('Copiar convite');
  await expect(ana.page.getByText('Convite copiado. Envie o link para o time.')).toBeVisible();
  const convite = await ana.page.evaluate(() => navigator.clipboard.readText());

  const bruno = await pessoa('Bruno');
  await bruno.page.goto(convite);
  await expect(bruno.page.getByLabel('Código da sala')).toHaveValue(convite.split('/sala/')[1]);
  await bruno.page.getByLabel('Seu nome').fill('Bruno');
  await bruno.clicar('Entrar na sala');

  await expect(ana.participantes).toHaveCount(2);
  await expect(bruno.page.getByRole('heading', { name: 'Login com Google' })).toBeVisible();
});

test('voltar à sala retoma o lugar, sem duplicar a pessoa', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  const codigo = await ana.criarSala();
  await bruno.entrar(codigo);
  await bruno.votar('8');
  await expect(ana.participantes.filter({ hasText: 'Bruno' })).toContainText('Votou');

  await bruno.page.reload();
  await expect(bruno.page.getByText('Seu voto: 8')).toBeVisible();

  await bruno.page.goto(`/?sala=${codigo}`);
  await bruno.page.getByLabel('Seu nome').fill('Bruno Lima');
  await bruno.clicar('Entrar na sala');
  await expect(ana.participantes.filter({ hasText: 'Bruno Lima' })).toContainText('Votou');
  await expect(ana.participantes).toHaveCount(2);
});

test('quem é removido entende o que houve e pode voltar', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  await bruno.entrar(await ana.criarSala());
  await bruno.clicar('Sair');
  await expect(bruno.dialogo).toBeVisible();

  await ana.clicar('Remover Bruno');
  await ana.clicar('Remover', ana.dialogo);
  await expect(bruno.page.getByText('O moderador removeu você da sala.')).toBeVisible();
  // A pergunta que estava aberta não acompanha Bruno até a página inicial.
  await expect(bruno.dialogo).toBeHidden();
  await expect(ana.participantes).toHaveCount(1);

  await bruno.clicar('Entrar na sala');
  await expect(ana.participantes).toHaveCount(2);
});

test('encerrar a sala avisa a todos e mantém o histórico', async ({ pessoa }) => {
  const [ana, bruno, visitante] = await Promise.all([pessoa('Ana'), pessoa('Bruno'), pessoa('Visitante')]);
  const codigo = await ana.criarSala();
  await bruno.entrar(codigo);
  await Promise.all([ana.votar('3'), bruno.votar('3')]);
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  await expect(ana.page.getByText('Consenso: as 2 pessoas escolheram 3.', { exact: true })).toBeVisible();

  await ana.clicar('Encerrar sala');
  await ana.clicar('Encerrar sala', ana.dialogo);
  await expect(bruno.page.getByRole('heading', { name: 'Sala encerrada' })).toBeVisible();

  await visitante.page.goto(`/sala/${codigo}/historico`);
  await expect(visitante.page.getByRole('link', { name: /Login com Google/ })).toContainText('2 votos');
});

test('um código que não existe é explicado, no link e no formulário', async ({ pessoa }) => {
  const { page } = await pessoa('Ana');
  await page.goto('/sala/ABCD2345');
  await expect(page.getByRole('heading', { name: 'Nenhuma sala com esse código' })).toBeVisible();

  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await page.getByRole('link', { name: 'Entrar em sala' }).click();
  await page.getByLabel('Seu nome').fill('Ana');
  await page.getByLabel('Código da sala').fill('abcd-2345');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Nenhuma sala com esse código')).toBeVisible();
});

test('a mesma pessoa vê a troca e a retirada do voto em outra aba', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  await ana.criarSala();
  await ana.votar('5');
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();

  const outraAba = await ana.page.context().newPage();
  await outraAba.goto(ana.page.url());
  await expect(outraAba.getByText('Seu voto: 5')).toBeVisible();
  await outraAba.getByRole('button', { name: '8', exact: true }).click();
  await expect(ana.carta('8')).toHaveAttribute('aria-pressed', 'true');
  await ana.carta('8').click();
  await expect(outraAba.getByText('Escolha uma carta')).toBeVisible();
  await expect(outraAba.getByText('0 de 1 votaram', { exact: true })).toBeVisible();
});
