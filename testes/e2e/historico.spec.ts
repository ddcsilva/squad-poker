import { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expect, Pessoa, test } from './pessoas';

let ana: Pessoa;

test.beforeEach(async ({ pessoa }) => {
  ana = await pessoa('Ana');
  await ana.criarSala();
  await ana.votar('Não sei estimar');
  await expect(ana.page.getByText('Todos votaram', { exact: true })).toBeVisible();
  await ana.clicar('Revelar votos');
  // No editor, café continua sendo uma pontuação válida, sem iniciar uma pausa.
  await ana.pontuacao.click();
  await ana.clicar('Preciso de uma pausa', ana.dialogo);
  await ana.clicar('Salvar');
  await expect(ana.pontuacao).toHaveAccessibleDescription('☕');
  await ana.clicar('Nova rodada');
  await ana.page.getByLabel('O que o time vai estimar agora?').fill('Recuperar senha');
  await ana.clicar('Iniciar rodada');
  await expect(ana.page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible();
  await ana.abrirPagina('Histórico');
});

test('exporta o histórico em PDF e a rodada em imagem', async () => {
  const pdf = await baixar(ana.page, 'Exportar PDF');
  expect(pdf.nome).toMatch(/^squad-poker-historico-.+\.pdf$/);
  expect(pdf.conteudo.subarray(0, 5).toString()).toBe('%PDF-');

  await ana.page.getByRole('link', { name: /Login com Google/ }).click();
  const imagem = await baixar(ana.page, 'Exportar imagem');
  expect(imagem.nome).toMatch(/^squad-poker-rodada-1-.+\.png$/);
  expect(imagem.conteudo.subarray(1, 4).toString()).toBe('PNG');
});

test('o botão voltar percorre as páginas sem tirar a pessoa da sala', async () => {
  const { page } = ana;
  await page.getByRole('link', { name: /Login com Google/ }).click();
  await expect(page.getByRole('button', { name: 'Exportar imagem' })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Rodadas concluídas' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Rodada 2' })).toBeVisible();
  await expect(ana.participantes).toHaveCount(1);
});

test('cada página abre no topo e o botão voltar devolve a posição da lista', async () => {
  const { page } = ana;
  await page.setViewportSize({ width: 390, height: 240 });
  const rolagem = () => page.evaluate(() => Math.round(scrollY));
  await page.getByRole('link', { name: /Login com Google/ }).scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const posicao = await rolagem();
  expect(posicao).toBeGreaterThan(0);

  await page.getByRole('link', { name: /Login com Google/ }).click();
  await expect(page.getByRole('button', { name: 'Exportar imagem' })).toBeVisible();
  await expect.poll(rolagem).toBe(0);
  await page.goBack();
  await expect.poll(rolagem).toBe(posicao);
});

async function baixar(page: Page, botao: string): Promise<{ nome: string; conteudo: Buffer }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: botao }).click(),
  ]);
  return { nome: download.suggestedFilename(), conteudo: await readFile(await download.path()) };
}
