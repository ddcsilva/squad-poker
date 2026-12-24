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
    await bruno.carta('Preciso de uma pausa').click();
    await expect(ana.dialogo).toHaveAccessibleName('Pedido de pausa');
    await conferir(page, 'pedido de pausa');
    await ana.clicar('15 min', ana.dialogo);
    await ana.clicar('Iniciar pausa', ana.dialogo);
    await expect(page.getByRole('timer')).toHaveText(/^(15:00|14:\d{2})$/, { useInnerText: true });
    await conferir(page, 'pausa do moderador');
    await expect(bruno.page.getByRole('timer')).toBeVisible();
    await conferir(bruno.page, 'pausa do participante');
    await ana.clicar('Encerrar pausa');
    const confirmacao = page.getByRole('dialog', { name: 'Encerrar a pausa agora?' });
    await expect(confirmacao).toBeVisible();
    await conferir(page, 'encerramento antecipado');
    await ana.clicar('Encerrar', confirmacao);
    await expect(ana.dialogo).toHaveCount(0);
    await ana.clicar('Revelar votos');
    await expect(ana.dialogo).toBeVisible();
    await conferir(page, 'confirmação');
    await ana.clicar('Revelar votos', ana.dialogo);
    await expect(page.getByText('Só uma pessoa votou', { exact: false }).last()).toBeVisible();
    await conferir(page, 'resultado do moderador');
    await ana.pontuacao.click();
    await ana.dialogo.getByLabel('Pontuação final').fill('7');
    await conferir(page, 'editar pontuação');
    await ana.clicar('Cancelar');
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
    await Promise.all([ana.votar('Não sei estimar'), bruno.votar('8')]);
    await expect(page.getByText('Todos votaram', { exact: true })).toBeVisible();
    await ana.clicar('Revelar votos');
    await expect(page.getByText('Refinar e trocar')).toBeVisible();
    await conferir(page, 'resultado com dúvida');
    await ana.clicar('Refinar e trocar');
    await conferir(page, 'refinar e trocar');
    await ana.dialogo.getByRole('textbox').fill('Recuperar por SMS');
    await ana.clicar('Confirmar troca');
    await expect(page.getByRole('heading', { name: 'Rodada 3' })).toBeVisible();
    await ana.abrirPagina('Histórico');
    await expect(page.getByRole('region', { name: 'A refinar' })).toBeVisible();
    await conferir(page, 'histórico com pendências');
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
  await page.keyboard.press('Enter');
  await expect(ana.dialogo.getByLabel('Pontuação final')).toBeFocused();
  await page.keyboard.type('8');
  await levarFoco(page, botao('Salvar'));
  await page.keyboard.press('Enter');
  await expect(ana.pontuacao).toBeFocused();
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

test('o atalho para o conteúdo leva o foco ao conteúdo sem sair da sala', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  const codigo = await ana.criarSala();
  const atalho = ana.page.getByRole('link', { name: 'Pular para o conteúdo' });
  await atalho.focus();
  await ana.page.keyboard.press('Enter');
  await expect(ana.page.getByRole('main')).toBeFocused();
  await expect(ana.page).toHaveURL(`/sala/${codigo}`);
});

test('o tema escolhido vale na hora e nas próximas visitas', async ({ pessoa }) => {
  const { page } = await pessoa('Ana', { colorScheme: 'light' });
  await page.goto('/');
  const fundo = page.locator('body');
  await expect(fundo).toHaveCSS('background-color', 'rgb(242, 245, 250)');

  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await expect(fundo).toHaveCSS('background-color', 'rgb(21, 29, 48)');
  await page.reload();
  await expect(fundo).toHaveCSS('background-color', 'rgb(21, 29, 48)');
  await expect(page.getByRole('button', { name: 'Usar tema claro' })).toBeVisible();
});

test('nada fica cortado em uma tela de 320 px', async ({ pessoa }) => {
  const ana = await pessoa('Ana Beatriz de Albuquerque Cavalcanti', { viewport: { width: 320, height: 640 } });
  await ana.criarSala('Recuperar a senha por e-mail ou SMS quando a pessoa troca de telefone');
  await ana.votar('13');
  expect(await foraDaTela(ana.page)).toEqual([]);

  await ana.clicar('Revelar votos');
  await expect(ana.pontuacao).toHaveAccessibleDescription('13');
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

test('cabe a rodada inteira no celular e no computador', async ({ pessoa }) => {
  const ana = await pessoa('Ana', { reducedMotion: 'reduce' });
  const { page } = ana;
  const tamanhos = [
    [320, 640],
    [390, 844],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
  ];
  async function conferirTamanhos(fase: string) {
    for (const [width, height] of tamanhos) {
      await test.step(`${fase} em ${width} × ${height}`, async () => {
        await page.setViewportSize({ width, height });
        await expect
          .poll(() =>
            page.evaluate(() => {
              const raiz = document.documentElement;
              return [raiz.scrollWidth - innerWidth, raiz.scrollHeight - innerHeight];
            })
          )
          .toEqual([0, 0]);
        if (fase === 'Votação') {
          const cartas = page.getByRole('group', { name: 'Escolha seu voto' }).getByRole('button');
          await expect(cartas).toHaveCount(9);
          await expect
            .poll(() =>
              cartas.evaluateAll(botoes =>
                botoes.every(botao => {
                  const { width, height, x, y } = botao.getBoundingClientRect();
                  return (
                    width >= 44 &&
                    height >= 44 &&
                    document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') === botao
                  );
                })
              )
            )
            .toBe(true);
        }
        if (fase !== 'Entrada') await expect(ana.controles).toBeInViewport({ ratio: 1 });
      });
    }
  }
  await page.goto('/');
  await page.getByLabel('Seu nome').waitFor();
  await conferirTamanhos('Entrada');
  await ana.criarSala('Entrar com a conta do Google');
  await ana.votar('5');
  await conferirTamanhos('Votação');
  await ana.clicar('Revelar votos');
  await expect(ana.pontuacao).toHaveAccessibleDescription('5');
  await conferirTamanhos('Resultado');
});

test('painel no celular mantém o voto em segredo e devolve o foco ao fechar', async ({ pessoa }) => {
  const ana = await pessoa('Ana', { viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });
  const { page } = ana;
  const bruno = await pessoa('Bruno');
  await bruno.entrar(await ana.criarSala());
  await bruno.votar('13');
  await expect(page.getByText('1 de 2 votaram', { exact: true })).toBeVisible();
  const abrir = page.getByRole('button', { name: 'Pessoas (2)' });
  const baralho = page.getByLabel('Escolha seu voto');
  const lugar = await baralho.boundingBox();
  await abrir.focus();
  await page.keyboard.press('Enter');
  await expect(ana.dialogo).toBeVisible();
  // A janela fica sobre a página, sem empurrar o que está atrás.
  expect(await baralho.boundingBox()).toEqual(lugar);
  await expect(ana.participantes.filter({ hasText: 'Bruno' })).toContainText('Votou');
  await expect(ana.dialogo.getByRole('img', { name: '13' })).toHaveCount(0);
  await conferir(page, 'painel de pessoas');
  await page.keyboard.press('Escape');
  await expect(abrir).toBeFocused();
  await ana.votar('5');
  await expect(page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  await expect(ana.pontuacao).toBeVisible();
  await abrir.click();
  await expect(ana.participantes.filter({ hasText: 'Bruno' }).getByRole('img', { name: '13' })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(ana.dialogo).toBeHidden();
  await expect(ana.participantes).toHaveCount(2);
});

test('o painel no celular acompanha a revelação de outra pessoa sem perder o foco', async ({ pessoa }) => {
  const ana = await pessoa('Ana');
  const bruno = await pessoa('Bruno', { viewport: { width: 360, height: 640 } });
  await bruno.entrar(await ana.criarSala());
  await ana.votar('8');
  await bruno.votar('5');
  const abrir = bruno.page.getByRole('button', { name: 'Pessoas (2)' });
  await abrir.click();
  await expect(bruno.dialogo).toBeVisible();
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  await expect(bruno.participantes.filter({ hasText: 'Ana' }).getByRole('img', { name: '8' })).toBeVisible();
  await bruno.page.keyboard.press('Escape');
  await expect(abrir).toBeFocused();
});

test('os créditos ficam no desktop e a instalação acompanha o botão de tema', async ({ pessoa }) => {
  const { page } = await pessoa('Ana', { viewport: { width: 1366, height: 768 } });
  await page.goto('/');
  await page.getByLabel('Seu nome').waitFor();
  const creditos = page.getByText('Desenvolvido por Danilo Silva');
  const instalar = page.getByRole('button', { name: 'Instalar o app' });
  const tema = page.getByRole('button', { name: /Usar tema/ });
  await expect(creditos).toBeVisible();
  const autor = page.getByRole('link', { name: 'Danilo Silva' });
  await expect(autor).toHaveAttribute('href', 'https://www.linkedin.com/in/ddcsilva/');
  await expect(autor).toHaveAttribute('target', '_blank');
  await page.evaluate(() => {
    const oferta = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => ({ outcome: 'dismissed' }),
    });
    window.dispatchEvent(oferta);
  });
  await expect(instalar).toHaveAttribute('title', 'Instalar o app');

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(creditos).toBeHidden();
    await expect(instalar).toBeInViewport({ ratio: 1 });
    await expect(tema).toBeInViewport({ ratio: 1 });
    await instalar.click({ trial: true });
    await tema.click({ trial: true });
  }
  await instalar.click();
  await expect(instalar).toBeHidden();
  await expect(tema).toBeVisible();
});
