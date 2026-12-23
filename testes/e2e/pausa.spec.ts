import { APIRequestContext } from '@playwright/test';
import { expect, Pessoa, test } from './pessoas';

const CAFE = 'Preciso de uma pausa';

test('os pedidos são anônimos, e só quem pediu aguarda a decisão', async ({ pessoa }) => {
  const [ana, bruno, carla] = await Promise.all([pessoa('Ana'), pessoa('Bruno'), pessoa('Carla')]);
  const codigo = await ana.criarSala();
  await Promise.all([bruno.entrar(codigo), carla.entrar(codigo)]);
  await bruno.votar('8');
  await bruno.carta(CAFE).click();
  await expect(bruno.page.getByText('Aguardando resposta do moderador')).toBeVisible();
  await expect(bruno.carta('8')).toBeDisabled();
  await expect(bruno.carta(CAFE)).toBeDisabled();
  await expect(ana.dialogo).toHaveAccessibleName('Pedido de pausa');
  await expect(ana.dialogo).toContainText('Uma pessoa solicitou uma pausa.');
  await expect(ana.page.getByRole('button', { name: 'Revelar votos', includeHidden: true })).toBeDisabled();
  await ana.page.keyboard.press('Escape');
  await expect(ana.dialogo).toBeVisible();

  await carla.votar('5');
  await expect(carla.page.getByText('2 de 3 votaram', { exact: true })).toBeVisible();
  await carla.carta(CAFE).click();
  await expect(ana.dialogo).toHaveCount(1);
  await expect(ana.dialogo).toContainText('2 pessoas solicitaram uma pausa.');
  await expect(ana.dialogo).not.toContainText(/Bruno|Carla/);
  await ana.clicar('Recusar', ana.dialogo);
  for (const participante of [bruno, carla]) {
    await expect(participante.page.getByText('Pausa recusada. Você pode continuar votando.')).toBeVisible();
    await expect(participante.carta(CAFE)).toBeEnabled();
  }
  await expect(bruno.carta('8')).toHaveAttribute('aria-pressed', 'true');
  await expect(carla.carta('5')).toHaveAttribute('aria-pressed', 'true');
  await bruno.votar('13');
  await expect(ana.controles.getByRole('button', { name: 'Revelar votos' })).toBeEnabled();
});

test('a pausa alcança quem chega depois e só o moderador pode antecipar a volta', async ({ pessoa, request }) => {
  const [ana, bruno, elisa] = await Promise.all([
    pessoa('Ana', { viewport: { width: 320, height: 640 } }),
    pessoa('Bruno'),
    pessoa('Elisa'),
  ]);
  const codigo = await ana.criarSala();
  await bruno.entrar(codigo);
  await Promise.all([ana.votar('5'), bruno.votar('8')]);
  await ana.carta(CAFE).click();
  await expect(ana.dialogo).toContainText('Uma pessoa solicitou uma pausa.');
  await bruno.carta(CAFE).click();
  await expect(ana.dialogo).toContainText('2 pessoas solicitaram uma pausa.');
  await ana.clicar('10 min', ana.dialogo);
  await ana.clicar('Iniciar pausa', ana.dialogo);
  await expect(ana.dialogo.getByRole('timer')).toHaveText(/^(10:00|09:\d{2})$/, { useInnerText: true });
  await expect(bruno.dialogo).toHaveAccessibleName('Pausa para o café');
  await expect(bruno.dialogo.getByRole('button', { name: 'Encerrar pausa' })).toHaveCount(0);
  await expect(ana.dialogo.getByRole('button', { name: 'Encerrar pausa' })).toBeInViewport({ ratio: 1 });

  await simularTempoDecorrido(request, codigo, 150);
  await Promise.all([bruno.page.reload(), elisa.entrar(codigo, 'Espectador')]);
  for (const participante of [ana, bruno, elisa]) {
    await expect(participante.dialogo.getByRole('timer')).toHaveText(/^07:\d{2}$/, { useInnerText: true });
    await expect(participante.dialogo).toContainText('Voltamos às');
  }
  await bruno.page.keyboard.press('Escape');
  await expect(bruno.dialogo).toBeVisible();
  await ana.clicar('Encerrar pausa');
  const confirmar = ana.page.getByRole('dialog', { name: 'Encerrar a pausa agora?' });
  await ana.clicar('Cancelar', confirmar);
  await expect(ana.dialogo.getByRole('timer')).toBeVisible();
  await ana.clicar('Encerrar pausa');
  await ana.clicar('Encerrar', confirmar);
  for (const participante of [ana, bruno, elisa]) {
    await expect(participante.dialogo).toHaveCount(0);
    await expect(participante.page.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
  }
  await expect(ana.carta('5')).toHaveAttribute('aria-pressed', 'true');
  await expect(bruno.carta('8')).toHaveAttribute('aria-pressed', 'true');
  await ana.clicar('Revelar votos');
  await expect(
    elisa.page.getByText('Empate entre 5 e 8. Vale conversar e votar de novo.', { exact: true })
  ).toBeVisible();
});

test('corrigir a hora do celular e retomar a aba não antecipa o fim da pausa', async ({ pessoa }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  await bruno.entrar(await ana.criarSala());
  await bruno.page.clock.setFixedTime(new Date(Date.now() - 3_600_000));
  await ana.carta(CAFE).click();
  await ana.clicar('5 min', ana.dialogo);
  await ana.clicar('Iniciar pausa', ana.dialogo);
  const tempo = bruno.dialogo.getByRole('timer');
  await expect(tempo).toHaveText(/^04:5\d$/, { useInnerText: true });
  await bruno.page.clock.setFixedTime(new Date());
  await bruno.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(tempo).toHaveText(/^04:5[0-8]$/, { useInnerText: true });
});

test.describe('duas pessoas abrem o mesmo pedido simultaneamente', () => {
  // O emulador pode rejeitar a criação concorrente antes da adesão à janela vencedora.
  // Apenas o erro HTTP do commit em disputa é esperado. Erros do app continuam reprovando.
  test.use({
    toleraErros:
      /^(Bruno|Carla): Failed to load resource: .*status of (403|409) .*127\.0\.0\.1:8080\/.*documents:commit/,
  });

  test('o contador inclui ambos e cada solicitante aguarda a mesma decisão', async ({ pessoa }) => {
    const [ana, bruno, carla] = await Promise.all([pessoa('Ana'), pessoa('Bruno'), pessoa('Carla')]);
    const codigo = await ana.criarSala();
    await Promise.all([bruno.entrar(codigo), carla.entrar(codigo)]);
    await Promise.all([bruno.carta(CAFE).click(), carla.carta(CAFE).click()]);
    await expect(ana.dialogo).toContainText('2 pessoas solicitaram uma pausa.');
    for (const participante of [bruno, carla]) {
      await expect(participante.page.getByText('Aguardando resposta do moderador')).toBeVisible();
      await expect(participante.carta('8')).toBeDisabled();
    }
    await ana.clicar('Recusar');
    for (const participante of [bruno, carla]) {
      await expect(participante.page.getByText('Pausa recusada. Você pode continuar votando.')).toBeVisible();
    }
  });
});

test('o pedido expira em um minuto e a pausa termina mesmo sem o moderador na sala', async ({ pessoa, request }) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  const codigo = await ana.criarSala();
  await bruno.entrar(codigo);
  await ana.abrirPagina('Histórico');
  await bruno.carta(CAFE).click();
  await expect(ana.dialogo).toContainText('Uma pessoa solicitou uma pausa.');
  const outraAba = new Pessoa('Bruno', await bruno.page.context().newPage());
  await outraAba.page.goto(bruno.page.url());
  await expect(outraAba.page.getByText('Aguardando resposta do moderador')).toBeVisible();
  await expect(outraAba.carta(CAFE)).toBeDisabled();
  await simularTempoDecorrido(request, codigo, 58);
  await expect(bruno.page.getByText('O pedido de pausa expirou. Você pode continuar votando.')).toBeVisible();
  await expect(ana.dialogo).toHaveCount(0);

  await bruno.votar('13');
  await bruno.carta(CAFE).click();
  await ana.clicar('5 min', ana.dialogo);
  await ana.clicar('Iniciar pausa', ana.dialogo);
  await expect(bruno.dialogo.getByRole('timer')).toHaveText(/^(05:00|04:\d{2})$/, { useInnerText: true });
  await ana.page.close();
  await simularTempoDecorrido(request, codigo, 298);
  await expect(bruno.dialogo).toHaveCount(0);
  await expect(bruno.carta('13')).toHaveAttribute('aria-pressed', 'true');
  await bruno.votar('3');
  await expect(outraAba.page.getByText('Seu voto: 3')).toBeVisible();
});

/** Altera só o início no emulador. Os navegadores e as regras continuam usando o relógio real. */
async function simularTempoDecorrido(request: APIRequestContext, codigo: string, segundos: number): Promise<void> {
  const base = 'http://127.0.0.1:8080/v1/projects/demo-squad-poker/databases/(default)/documents';
  const resposta = await request.patch(`${base}/salas/${codigo}/votacoes/1/pausas/atual`, {
    headers: { Authorization: 'Bearer owner' },
    params: { 'updateMask.fieldPaths': 'inicio', 'currentDocument.exists': true },
    data: { fields: { inicio: { timestampValue: new Date(Date.now() - segundos * 1000).toISOString() } } },
  });
  await expect(resposta).toBeOK();
}

test('toca duas notas uma vez por pausa, respeita o silêncio individual e não repete ao recarregar', async ({
  pessoa,
  request,
}) => {
  const [ana, bruno] = await Promise.all([pessoa('Ana'), pessoa('Bruno')]);
  for (const { page } of [ana, bruno]) {
    await page.context().addInitScript(() => {
      const iniciar = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (quando) {
        const html = document.documentElement;
        html.dataset['notas'] = String(Number(html.dataset['notas'] ?? 0) + 1);
        iniciar.call(this, quando);
      };
    });
  }
  const codigo = await ana.criarSala();
  await bruno.entrar(codigo);
  const iniciar = async () => {
    await ana.carta(CAFE).click();
    await ana.clicar('5 min', ana.dialogo);
    await ana.clicar('Iniciar pausa', ana.dialogo);
    await expect(bruno.dialogo).toHaveAccessibleName('Pausa para o café');
  };
  await iniciar();
  await ana.clicar('Testar som');
  const notas = ana.page.locator('html');
  await expect(notas).toHaveAttribute('data-notas', '2');
  await bruno.clicar('Som ativado');
  await expect(bruno.dialogo).toContainText('Som desligado');
  await ana.clicar('Encerrar pausa');
  await ana.clicar('Encerrar');
  await expect(bruno.page.getByText('Pausa encerrada. Vamos continuar?')).toBeVisible();
  await expect(notas).toHaveAttribute('data-notas', '4');
  const outraAba = new Pessoa('Ana', await ana.page.context().newPage());
  await outraAba.page.goto(ana.page.url());
  await expect(outraAba.carta(CAFE)).toBeEnabled();
  await outraAba.votar('5');
  await iniciar();
  await expect(outraAba.dialogo).toHaveAccessibleName('Pausa para o café');
  await bruno.page.reload();
  await expect(bruno.dialogo).toContainText('Som desligado');
  await simularTempoDecorrido(request, codigo, 298);
  await expect(outraAba.dialogo).toHaveCount(0);
  const contar = (pessoa: Pessoa) => pessoa.page.evaluate(() => Number(document.documentElement.dataset['notas'] ?? 0));
  await expect.poll(async () => (await contar(ana)) + (await contar(outraAba))).toBe(6);
  await expect(bruno.dialogo).toHaveCount(0);
  await expect(bruno.page.locator('html')).not.toHaveAttribute('data-notas', /.+/);
  await ana.page.reload();
  await expect(ana.carta(CAFE)).toBeEnabled();
  await expect(ana.page.getByText('Pausa encerrada. Vamos continuar?')).toHaveCount(0);
  await expect(notas).not.toHaveAttribute('data-notas', /.+/);
});
