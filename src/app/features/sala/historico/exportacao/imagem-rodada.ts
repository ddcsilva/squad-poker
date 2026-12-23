import { formatarCodigoSala } from '@domain/sala/codigo-sala';
import { Rodada, Sala } from '@domain/sala/sala.model';
import { baixarArquivo, dataParaArquivo, formatarDataHora } from './baixar-arquivo';

const LARGURA = 640;
const MARGEM = 32;
const ESCALA = 2;
const COLUNAS = 4;
const FONTE = "'Rubik Variable', system-ui, sans-serif";

const COR = {
  marca: '#3f51b5',
  nevoa: '#e8eaf6',
  texto: '#1d2142',
  textoSuave: '#5a6085',
  borda: '#dfe2f0',
  fundo: '#ffffff',
};

export async function baixarImagem(rodada: Rodada, sala: Sala): Promise<void> {
  // O canvas não espera a fonte: sem isto, um texto ainda não usado na tela sairia em outra.
  await document.fonts.load(`16px ${FONTE}`);
  const canvas = desenharRodada(rodada, sala.codigo);
  const imagem = await new Promise<Blob | null>(resolver => canvas.toBlob(resolver, 'image/png'));
  if (!imagem) throw new Error('O navegador não conseguiu gerar a imagem.');
  baixarArquivo(imagem, `squad-poker-rodada-${rodada.numero}-${dataParaArquivo(rodada.encerradaEm)}.png`);
}

/** Desenha o resultado de uma rodada em um canvas pronto para virar PNG. */
function desenharRodada(rodada: Rodada, codigoSala: string): HTMLCanvasElement {
  const { votos } = rodada;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  ctx.font = `600 22px ${FONTE}`;
  const descricao = quebrarLinhas(ctx, rodada.descricao, LARGURA - MARGEM * 2);

  const alturaCartao = 116;
  const espaco = 12;
  const linhas = Math.ceil(votos.length / COLUNAS);
  const topoDescricao = 128;
  const topoPontuacao = topoDescricao + descricao.length * 30 + 28;
  const topoVotos = topoPontuacao + 148;
  const altura = topoVotos + linhas * (alturaCartao + espaco) + 56;

  canvas.width = LARGURA * ESCALA;
  canvas.height = altura * ESCALA;
  ctx.scale(ESCALA, ESCALA);
  ctx.textBaseline = 'middle';

  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, LARGURA, altura);

  ctx.fillStyle = COR.nevoa;
  ctx.fillRect(0, 0, LARGURA, 80);
  escrever(ctx, '♠ Squad Poker', MARGEM, 34, { cor: COR.marca, fonte: `700 24px ${FONTE}` });
  escrever(ctx, `Sala ${formatarCodigoSala(codigoSala)}`, MARGEM, 60, {
    cor: COR.textoSuave,
    fonte: `400 13px ${FONTE}`,
  });
  escrever(ctx, formatarDataHora(rodada.encerradaEm), LARGURA - MARGEM, 60, {
    cor: COR.textoSuave,
    fonte: `400 13px ${FONTE}`,
    alinhamento: 'right',
  });

  escrever(ctx, `Rodada ${rodada.numero}`, LARGURA / 2, topoDescricao - 20, {
    cor: COR.textoSuave,
    fonte: `400 15px ${FONTE}`,
    alinhamento: 'center',
  });
  descricao.forEach((linha, i) =>
    escrever(ctx, linha, LARGURA / 2, topoDescricao + 10 + i * 30, {
      cor: COR.texto,
      fonte: `600 22px ${FONTE}`,
      alinhamento: 'center',
    })
  );

  ctx.fillStyle = COR.marca;
  ctx.beginPath();
  ctx.roundRect(LARGURA / 2 - 60, topoPontuacao, 120, 116, 12);
  ctx.fill();
  escrever(ctx, rodada.pontuacaoFinal || '–', LARGURA / 2, topoPontuacao + 48, {
    cor: '#ffffff',
    fonte: `700 48px ${FONTE}`,
    alinhamento: 'center',
  });
  escrever(ctx, 'Pontuação final', LARGURA / 2, topoPontuacao + 94, {
    cor: '#ffffff',
    fonte: `400 13px ${FONTE}`,
    alinhamento: 'center',
  });

  const larguraCartao = (LARGURA - MARGEM * 2 - espaco * (COLUNAS - 1)) / COLUNAS;
  votos.forEach((voto, i) => {
    const linha = Math.floor(i / COLUNAS);
    // A última linha, quando incompleta, fica centralizada.
    const naLinha = Math.min(COLUNAS, votos.length - linha * COLUNAS);
    const recuo = ((COLUNAS - naLinha) * (larguraCartao + espaco)) / 2;
    const x = MARGEM + recuo + (i % COLUNAS) * (larguraCartao + espaco);
    const y = topoVotos + linha * (alturaCartao + espaco);

    ctx.strokeStyle = COR.borda;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, larguraCartao, alturaCartao, 8);
    ctx.stroke();

    escrever(ctx, voto.valor, x + larguraCartao / 2, y + 44, {
      cor: COR.marca,
      fonte: `700 32px ${FONTE}`,
      alinhamento: 'center',
    });
    ctx.font = `400 13px ${FONTE}`;
    escrever(ctx, encurtar(ctx, voto.nome, larguraCartao - 20), x + larguraCartao / 2, y + 90, {
      cor: COR.texto,
      fonte: `400 13px ${FONTE}`,
      alinhamento: 'center',
    });
  });

  escrever(ctx, 'Desenvolvido por Danilo Silva', LARGURA / 2, altura - 28, {
    cor: COR.textoSuave,
    fonte: `400 12px ${FONTE}`,
    alinhamento: 'center',
  });

  return canvas;
}

function escrever(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  estilo: { cor: string; fonte: string; alinhamento?: CanvasTextAlign }
): void {
  ctx.fillStyle = estilo.cor;
  ctx.font = estilo.fonte;
  ctx.textAlign = estilo.alinhamento ?? 'left';
  ctx.fillText(texto, x, y);
}

function quebrarLinhas(ctx: CanvasRenderingContext2D, texto: string, larguraMaxima: number): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/)) {
    const candidata = atual ? `${atual} ${palavra}` : palavra;
    if (atual && ctx.measureText(candidata).width > larguraMaxima) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = candidata;
    }
  }
  return [...linhas, atual].map(linha => encurtar(ctx, linha, larguraMaxima));
}

function encurtar(ctx: CanvasRenderingContext2D, texto: string, larguraMaxima: number): string {
  if (ctx.measureText(texto).width <= larguraMaxima) return texto;
  let corte = texto;
  while (corte && ctx.measureText(`${corte}…`).width > larguraMaxima) corte = corte.slice(0, -1);
  return `${corte}…`;
}
