import { Page } from '@playwright/test';
import { setTimeout } from 'node:timers/promises';
import { expect, Pessoa, test } from './pessoas';

const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-squad-poker/databases/(default)/documents';

test('todos os votos dados ao mesmo tempo são contados', async ({ pessoa }) => {
  const time = await Promise.all(['Ana', 'Bruno', 'Carla', 'Davi'].map(nome => pessoa(nome)));
  const [ana, ...convidados] = time;
  const codigo = await ana.criarSala();
  await Promise.all(convidados.map(convidado => convidado.entrar(codigo)));

  const votacoes = [
    { cartas: ['5', '5', '5', '8'], resumo: 'A carta mais votada foi 5, com 3 de 4 votos.' },
    { cartas: ['13', '13', '13', '13'], resumo: 'Consenso: as 4 pessoas escolheram 13.' },
    { cartas: ['1', '2', '3', '21'], resumo: 'Empate entre 1, 2, 3 e 21. Vale conversar e votar de novo.' },
  ];
  for (const { cartas, resumo } of votacoes) {
    await Promise.all(time.map(({ page }) => expect(page.getByText('0 de 4 votaram', { exact: true })).toBeVisible()));
    await Promise.all(time.map((participante, i) => participante.votar(cartas[i])));
    await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();

    await ana.clicar('Revelar votos');
    await Promise.all(time.map(({ page }) => expect(page.getByText(resumo, { exact: true })).toBeVisible()));
    await ana.clicar('Votar de novo');
  }
});

test('ninguém lê o voto dos outros antes da revelação', async ({ pessoa, request }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  const codigo = await ana.criarSala();
  await bruno.entrar(codigo);
  await ana.votar('13');
  await expect(bruno.page.getByText('1 de 2 votaram', { exact: true })).toBeVisible();

  // Direto na API do Firestore, com a credencial de Bruno: é o que daria para tentar pelo DevTools.
  const headers = { Authorization: `Bearer ${await lerCredencial(bruno.page)}` };
  const lerVotos = () => request.get(`${DOCUMENTOS}/salas/${codigo}/votacoes/1/votos`, { headers });
  expect((await lerVotos()).status()).toBe(403);

  await ana.clicar('Revelar votos');
  await ana.clicar('Revelar votos', ana.dialogo);
  await expect(bruno.page.getByText('Só uma pessoa votou, e escolheu 13.', { exact: true })).toBeVisible();
  expect(await (await lerVotos()).json()).toMatchObject({ documents: [{ fields: { valor: { stringValue: '13' } } }] });
});

test('quem usa o nome do criador não vira moderador', async ({ pessoa }) => {
  const [ana, outraAna] = await Promise.all([pessoa('Ana'), pessoa('Ana')]);
  await outraAna.entrar(await ana.criarSala());

  await expect(ana.participantes).toHaveCount(2);
  await expect(ana.controles).toBeVisible();
  await expect(outraAna.controles).toBeHidden();
  await expect(outraAna.page.getByRole('button', { name: /^Remover/ })).toHaveCount(0);
});

test('quem vota e revela em seguida não perde o próprio voto', async ({ pessoa }) => {
  // Sem service worker, para o Playwright alcançar o canal por onde os votos são enviados.
  const [ana, elisa] = await Promise.all([pessoa('Ana', { serviceWorkers: 'block' }), pessoa('Elisa')]);
  await elisa.entrar(await ana.criarSala(), 'Espectador');
  await ana.page.route(/Firestore\/Write\/channel/, async rota => {
    await setTimeout(300);
    await rota.continue();
  });

  await ana.votar('5');
  await ana.clicar('Revelar votos');
  // A tela de Ana mostraria o voto mesmo antes de ele ser aceito.
  await expect(elisa.page.getByText('Só uma pessoa votou, e escolheu 5.', { exact: true })).toBeVisible();
  await ana.page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('revelar com votos faltando pede confirmação e diz quem falta', async ({ pessoa }) => {
  const [ana, bruno, elisa] = await Promise.all([pessoa('Ana'), pessoa('Bruno'), pessoa('Elisa')]);
  const codigo = await ana.criarSala();
  await Promise.all([bruno.entrar(codigo), elisa.entrar(codigo, 'Espectador')]);
  await expect(elisa.page.getByText('Você acompanha como espectador')).toBeVisible();
  await ana.votar('5');

  await ana.clicar('Revelar votos');
  await expect(ana.dialogo).toContainText('Bruno ainda não votou.');
  await ana.clicar('Cancelar', ana.dialogo);
  await expect(bruno.page.getByText('1 de 2 votaram', { exact: true })).toBeVisible();

  await ana.clicar('Revelar votos');
  await ana.clicar('Revelar votos', ana.dialogo);
  await expect(elisa.page.getByText('Só uma pessoa votou, e escolheu 5.', { exact: true })).toBeVisible();
});

test('uma edição aberta em outra aba não sobrescreve um ajuste mais recente', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  await ana.criarSala();
  await ana.votar('13');
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  await expect(ana.pontuacao).toHaveAccessibleDescription('13');
  const outra = new Pessoa('Ana', await ana.page.context().newPage());
  await outra.page.goto(ana.page.url());
  await outra.pontuacao.click();
  await outra.clicar('5', outra.dialogo);

  await ana.pontuacao.click();
  await ana.clicar('8', ana.dialogo);
  await ana.clicar('Salvar');
  await expect(ana.pontuacao).toHaveAccessibleDescription('8');
  await outra.clicar('Salvar');
  await expect(outra.dialogo.getByRole('alert')).toContainText('outra aba');
  await outra.clicar('Cancelar');
  await expect(outra.pontuacao).toHaveAccessibleDescription('8');
});

test('a pontuação do moderador vale para todos e vai ao histórico', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  await bruno.entrar(await ana.criarSala());
  await Promise.all([ana.votar('5'), bruno.votar('8')]);
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');

  await ana.pontuacao.click();
  const campo = ana.dialogo.getByLabel('Pontuação final');
  await campo.fill('muito');
  await ana.clicar('Salvar');
  await expect(ana.dialogo.getByText(/Use um número de 0 a 100/)).toBeVisible();
  await campo.fill('6.5');
  await expect(ana.dialogo.getByText(/não faz parte do baralho/)).toBeVisible();
  await ana.dialogo.getByLabel('Justificativa').fill('Escopo revisado');
  await expect(bruno.page.getByText('Escopo revisado')).toHaveCount(0);
  await ana.clicar('Salvar');
  await expect(bruno.page.getByText('6,5', { exact: true })).toBeVisible();
  await expect(bruno.page.getByText('Definida pelo moderador')).toBeVisible();
  await expect(bruno.page.getByText('Escopo revisado')).toBeVisible();
  await ana.clicar('Nova rodada');
  await ana.page.getByLabel('O que o time vai estimar agora?').fill('Recuperar senha');
  await ana.page.keyboard.press('Enter');

  await expect(bruno.page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible();
  await expect(bruno.page.getByRole('heading', { name: 'Recuperar senha' })).toBeVisible();
  await expect(bruno.page.getByText('0 de 2 votaram', { exact: true })).toBeVisible();
  await bruno.abrirPagina('Histórico');
  const rodada = bruno.page.getByRole('link', { name: /Login com Google/ });
  await expect(rodada).toContainText('6,5');
  await expect(rodada).not.toContainText('Escopo revisado');
  await rodada.click();
  await expect(bruno.page.getByText('Escopo revisado')).toBeVisible();
});

/** O token de acesso que o Firebase guarda no navegador da pessoa. */
function lerCredencial(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const abertura = indexedDB.open('firebaseLocalStorageDb');
        abertura.onerror = () => reject(abertura.error);
        abertura.onsuccess = () => {
          const loja = abertura.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage');
          const leitura = loja.getAll();
          leitura.onerror = () => reject(leitura.error);
          leitura.onsuccess = () => resolve(leitura.result[0].value.stsTokenManager.accessToken);
        };
      })
  );
}

test('moderador espectador acompanha o time e revela a rodada pelo celular', async ({ pessoa }) => {
  const ana = await pessoa('Ana', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const { page } = ana;
  await page.goto('/');
  await page.getByLabel('Seu nome').fill('Ana');
  await page.getByText('Espectador', { exact: true }).tap();
  await page.getByLabel('O que o time vai estimar?').fill('Login com Google');
  await page.getByRole('button', { name: 'Criar sala' }).tap();
  await expect(page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
  const codigo = page.url().split('/sala/')[1];
  const [bruno, carla] = await Promise.all([pessoa('Bruno'), pessoa('Carla')]);
  await Promise.all([bruno.entrar(codigo), carla.entrar(codigo)]);
  await bruno.carta('Preciso de uma pausa').click();
  await expect(ana.dialogo).toHaveAccessibleName('Pedido de pausa');
  await ana.dialogo.getByRole('button', { name: 'Recusar' }).tap();
  await bruno.votar('8');
  await expect(page.getByText('1 de 2 votaram', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pessoas (3)' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Escolha seu voto' })).toHaveCount(0);
  await carla.votar('Não sei estimar');
  await expect(page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Revelar votos' }).tap();
  await expect(ana.pontuacao).toHaveAccessibleDescription('Sem pontuação');
  await expect(page.getByText('Empate entre 8 e ?. Vale conversar e votar de novo.', { exact: true })).toBeVisible();
});
