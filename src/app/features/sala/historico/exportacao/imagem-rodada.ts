import { formatarCodigoSala } from '@domain/sala/codigo-sala';
import { Rodada, Sala } from '@domain/sala/sala.model';
import { apurar, descreverApuracao } from '@domain/sala/votacao';
import { baixarArquivo, dataParaArquivo, formatarDataHora } from './baixar-arquivo';

const LARGURA = 640;
const MARGEM = 32;
const ESCALA = 2;
const COLUNAS = 4;
const FONTE = "'Rubik Variable', system-ui, sans-serif";

const COR = {
  marca: '#3f51b5',
  marcaForte: '#32429b',
  nevoa: '#e8eaf6',
  moldura: '#e4e7f4',
  especial: '#f8f9fd',
  texto: '#1d2142',
  textoSuave: '#5a6085',
  borda: '#dfe2f0',
  fundo: '#ffffff',
};

export function tamanhoFontePontuacao(texto: string): number {
  if (texto.length > 3) return 30;
  if (texto.length > 2) return 36;
  return 48;
}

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
  const apuracao = apurar(votos.map(({ valor }) => valor));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  ctx.font = `600 22px ${FONTE}`;
  const descricao = quebrarLinhas(ctx, rodada.descricao, LARGURA - MARGEM * 2);

  ctx.font = `400 14px ${FONTE}`;
  const resumo = quebrarLinhas(ctx, descreverApuracao(apuracao), LARGURA - MARGEM * 2);

  const alturaCartao = 124;
  const espaco = 14;
  const linhas = votos.length ? Math.ceil(votos.length / COLUNAS) : 0;
  const topoDescricao = 128;
  const topoPontuacao = topoDescricao + descricao.length * 30 + 24;
  const topoResumo = topoPontuacao + 148;
  const topoVotos = topoResumo + resumo.length * 22 + 24;
  const altura = topoVotos + (linhas ? linhas * (alturaCartao + espaco) : 24) + 52;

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

  const gradiente = ctx.createLinearGradient(0, topoPontuacao, 0, topoPontuacao + 132);
  gradiente.addColorStop(0, COR.marca);
  gradiente.addColorStop(1, COR.marcaForte);
  ctx.fillStyle = gradiente;
  ctx.beginPath();
  ctx.roundRect(LARGURA / 2 - 58, topoPontuacao, 116, 132, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(LARGURA / 2 - 52, topoPontuacao + 6, 104, 120, 8);
  ctx.stroke();

  const pontuacaoTexto = rodada.pontuacaoFinal || '–';
  if (pontuacaoTexto === '☕') {
    desenharCafe(ctx, LARGURA / 2, topoPontuacao + 54, 34, '#ffffff');
  } else {
    escrever(ctx, pontuacaoTexto, LARGURA / 2, topoPontuacao + 54, {
      cor: '#ffffff',
      fonte: `700 ${tamanhoFontePontuacao(pontuacaoTexto)}px ${FONTE}`,
      alinhamento: 'center',
    });
  }
  escrever(ctx, 'Pontuação final', LARGURA / 2, topoPontuacao + 104, {
    cor: '#ffffff',
    fonte: `400 12px ${FONTE}`,
    alinhamento: 'center',
  });

  resumo.forEach((linha, i) =>
    escrever(ctx, linha, LARGURA / 2, topoResumo + i * 22, {
      cor: COR.textoSuave,
      fonte: `400 14px ${FONTE}`,
      alinhamento: 'center',
    })
  );

  const larguraCartao = (LARGURA - MARGEM * 2 - espaco * (COLUNAS - 1)) / COLUNAS;
  votos.forEach((voto, i) => {
    const linha = Math.floor(i / COLUNAS);
    // A última linha, quando incompleta, fica centralizada.
    const naLinha = Math.min(COLUNAS, votos.length - linha * COLUNAS);
    const recuo = ((COLUNAS - naLinha) * (larguraCartao + espaco)) / 2;
    const x = MARGEM + recuo + (i % COLUNAS) * (larguraCartao + espaco);
    const y = topoVotos + linha * (alturaCartao + espaco);
    const destaque = apuracao.maisVotadas.includes(voto.valor);
    const especial = voto.valor === '?' || voto.valor === '☕';

    ctx.fillStyle = destaque ? '#eef0fb' : especial ? COR.especial : COR.fundo;
    ctx.strokeStyle = destaque ? COR.marca : COR.borda;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(x, y, larguraCartao, alturaCartao, 10);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = destaque ? 'rgba(63, 81, 181, 0.25)' : COR.moldura;
    ctx.lineWidth = 1;
    if (especial && !destaque) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 5, larguraCartao - 10, alturaCartao - 10, 6);
    ctx.stroke();
    ctx.restore();

    const corValor = destaque ? COR.marca : COR.texto;
    if (voto.valor === '☕') {
      desenharCafe(ctx, x + larguraCartao / 2, y + 48, 28, corValor);
    } else {
      escrever(ctx, voto.valor, x + larguraCartao / 2, y + 48, {
        cor: corValor,
        fonte: `700 32px ${FONTE}`,
        alinhamento: 'center',
      });
    }

    ctx.font = `400 13px ${FONTE}`;
    const nome = encurtar(ctx, voto.nome, larguraCartao - 34);
    const larguraNome = ctx.measureText(nome).width;
    const inicioLegenda = x + (larguraCartao - (larguraNome + 14)) / 2;

    ctx.fillStyle = voto.cor;
    ctx.beginPath();
    ctx.arc(inicioLegenda + 4, y + 96, 4.5, 0, Math.PI * 2);
    ctx.fill();

    escrever(ctx, nome, inicioLegenda + 14, y + 96, {
      cor: COR.texto,
      fonte: `400 13px ${FONTE}`,
      alinhamento: 'left',
    });
  });

  escrever(ctx, 'Desenvolvido por Danilo Silva', LARGURA / 2, altura - 28, {
    cor: COR.textoSuave,
    fonte: `400 12px ${FONTE}`,
    alinhamento: 'center',
  });

  return canvas;
}

/** Desenha o mesmo ícone de café da interface em vetor, evitando emojis nativos diferentes por sistema. */
function desenharCafe(ctx: CanvasRenderingContext2D, cx: number, cy: number, tamanho: number, cor: string): void {
  const escala = tamanho / 24;
  ctx.save();
  ctx.translate(cx - tamanho / 2, cy - tamanho / 2);
  ctx.scale(escala, escala);
  ctx.strokeStyle = cor;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D('M17 9h1a3 3 0 010 6h-1M4 9h13v6a4 4 0 01-4 4H8a4 4 0 01-4-4V9zM8 3v2M12.5 3v2'));
  ctx.restore();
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

interface MedidorTexto {
  measureText(texto: string): { width: number };
}

export function quebrarLinhas(ctx: MedidorTexto, texto: string, larguraMaxima: number): string[] {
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

export function encurtar(ctx: MedidorTexto, texto: string, larguraMaxima: number): string {
  if (ctx.measureText(texto).width <= larguraMaxima) return texto;
  const caracteres = Array.from(texto);
  while (caracteres.length && ctx.measureText(`${caracteres.join('')}…`).width > larguraMaxima) {
    caracteres.pop();
  }
  return `${caracteres.join('')}…`;
}
