import { formatarCodigoSala } from '@domain/sala/codigo-sala';
import { linhasDoAjuste } from '@domain/sala/pontuacao';
import { Rodada, Sala } from '@domain/sala/sala.model';
import { apurar, descreverApuracao } from '@domain/sala/votacao';
import { TRACO_CAFE } from '@shared/ui/carta-poker/desenhos';
import { baixarArquivo, dataParaArquivo, formatarDataHora } from './baixar-arquivo';
import { carregarMarca, COR } from './identidade';

const LARGURA = 640;
const MARGEM = 32;
const ESCALA = 2;
const COLUNAS = 4;
const FONTE = "'Rubik Variable', system-ui, sans-serif";
const ALTURA_CARTA = 140;
const ESCALA_VOTO = 0.8;

export function tamanhoFontePontuacao(texto: string): number {
  if (texto.length > 3) return 30;
  if (texto.length > 2) return 36;
  return 48;
}

export async function baixarImagem(rodada: Rodada, sala: Sala): Promise<void> {
  // O canvas não espera a fonte: sem isto, um texto ainda não usado na tela sairia em outra.
  const [marca] = await Promise.all([carregarMarca(), document.fonts.load(`16px ${FONTE}`)]);
  const canvas = desenharRodada(rodada, sala.codigo, marca);
  const imagem = await new Promise<Blob | null>(resolver => canvas.toBlob(resolver, 'image/png'));
  if (!imagem) throw new Error('O navegador não conseguiu gerar a imagem.');
  baixarArquivo(imagem, `squad-poker-rodada-${rodada.numero}-${dataParaArquivo(rodada.encerradaEm)}.png`);
}

/** Desenha o resultado de uma rodada em um canvas pronto para virar PNG. */
function desenharRodada(rodada: Rodada, codigoSala: string, marca?: HTMLCanvasElement): HTMLCanvasElement {
  const { votos } = rodada;
  const apuracao = apurar(votos.map(({ valor }) => valor));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  ctx.font = `600 22px ${FONTE}`;
  const descricao = quebrarLinhas(ctx, rodada.descricao, LARGURA - MARGEM * 2);

  ctx.font = `400 14px ${FONTE}`;
  const resumo = [...linhasDoAjuste(rodada), descreverApuracao(apuracao)].flatMap(linha =>
    quebrarLinhas(ctx, linha, LARGURA - MARGEM * 2)
  );

  const alturaCartao = ALTURA_CARTA * ESCALA_VOTO + 32;
  const espaco = 14;
  const linhas = votos.length ? Math.ceil(votos.length / COLUNAS) : 0;
  const topoDescricao = 128;
  const topoPontuacao = topoDescricao + descricao.length * 30 + 24;
  const topoResumo = topoPontuacao + ALTURA_CARTA + 50;
  const topoVotos = topoResumo + resumo.length * 22 + 24;
  const altura = topoVotos + (linhas ? linhas * (alturaCartao + espaco) : 24) + 52;

  canvas.width = LARGURA * ESCALA;
  canvas.height = altura * ESCALA;
  ctx.scale(ESCALA, ESCALA);
  ctx.textBaseline = 'middle';

  ctx.fillStyle = COR.papel;
  ctx.fillRect(0, 0, LARGURA, altura);

  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, LARGURA, 80);
  if (marca) ctx.drawImage(marca, MARGEM, 13, 38, 36);
  escrever(ctx, 'Squad Poker', MARGEM + (marca ? 45 : 0), 32, { cor: COR.texto, fonte: `700 24px ${FONTE}` });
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

  desenharCarta(ctx, rodada.pontuacaoFinal || '–', LARGURA / 2, topoPontuacao, 'final');
  escrever(ctx, 'Pontuação final', LARGURA / 2, topoPontuacao + ALTURA_CARTA + 17, {
    cor: COR.texto,
    fonte: `500 14px ${FONTE}`,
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
    desenharCarta(ctx, voto.valor, x + larguraCartao / 2, y, destaque ? 'destaque' : 'voto');

    ctx.font = `400 13px ${FONTE}`;
    const [nome, ...restante] = quebrarLinhas(ctx, voto.nome, larguraCartao - 22);
    const segundaLinha = encurtar(ctx, restante.join(' '), larguraCartao - 8);
    const larguraNome = ctx.measureText(nome).width;
    const inicioLegenda = x + (larguraCartao - (larguraNome + 14)) / 2;
    const yLegenda = y + ALTURA_CARTA * ESCALA_VOTO + 14;

    ctx.fillStyle = voto.cor;
    ctx.beginPath();
    ctx.arc(inicioLegenda + 4, yLegenda, 4.5, 0, Math.PI * 2);
    ctx.fill();

    escrever(ctx, nome, inicioLegenda + 14, yLegenda, {
      cor: COR.texto,
      fonte: `400 13px ${FONTE}`,
      alinhamento: 'left',
    });
    if (segundaLinha) {
      escrever(ctx, segundaLinha, x + larguraCartao / 2, yLegenda + 15, {
        cor: COR.texto,
        fonte: `400 13px ${FONTE}`,
        alinhamento: 'center',
      });
    }
  });

  escrever(ctx, 'Desenvolvido por Danilo Silva', LARGURA / 2, altura - 28, {
    cor: COR.textoSuave,
    fonte: `400 12px ${FONTE}`,
    alinhamento: 'center',
  });

  return canvas;
}

/** Mesma grade de 100 × 140 unidades usada na face SVG do baralho. */
function desenharCarta(
  ctx: CanvasRenderingContext2D,
  valor: string,
  centro: number,
  topo: number,
  tipo: 'final' | 'destaque' | 'voto'
): void {
  const final = tipo === 'final';
  const destaque = tipo === 'destaque';
  const cor = final ? COR.papel : destaque ? COR.marca : COR.texto;
  ctx.save();
  ctx.translate(centro, topo);
  if (!final) ctx.scale(ESCALA_VOTO, ESCALA_VOTO);
  ctx.beginPath();
  ctx.roundRect(-50, 0, 100, ALTURA_CARTA, 12);
  ctx.fillStyle = final ? COR.selecionada : destaque ? COR.nevoa : COR.papel;
  ctx.fill();
  if (!final) {
    ctx.strokeStyle = destaque ? COR.marca : COR.borda;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.translate(0, ALTURA_CARTA / 2);
  if (valor !== '–') {
    ctx.fillStyle = final ? COR.papel : COR.marca;
    desenharCanto(ctx, 0);
    desenharCanto(ctx, Math.PI);
  }
  if (valor === '☕') {
    ctx.translate(-22, -21);
    ctx.scale(1.8, 1.8);
    ctx.strokeStyle = cor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(TRACO_CAFE));
  } else {
    escrever(ctx, valor, 0, 0, {
      cor,
      fonte: `640 ${tamanhoFontePontuacao(valor)}px ${FONTE}`,
      alinhamento: 'center',
    });
  }
  ctx.restore();
}

function desenharCanto(ctx: CanvasRenderingContext2D, giro: number): void {
  ctx.save();
  ctx.rotate(giro);
  ctx.translate(-41, -62);
  ctx.scale(1.2, 1.2);
  for (const [x, angulo, opacidade] of [
    [4, -19, 0.36],
    [8, 12, 0.8],
  ]) {
    ctx.save();
    ctx.translate(x, 7);
    ctx.rotate((angulo * Math.PI) / 180);
    ctx.globalAlpha = opacidade;
    ctx.beginPath();
    ctx.roundRect(-3, -5, 6, 10, 1.6);
    ctx.fill();
    ctx.restore();
  }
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
    if (ctx.measureText(atual).width > larguraMaxima) {
      const caracteres = Array.from(atual);
      atual = '';
      for (const caractere of caracteres) {
        if (atual && ctx.measureText(atual + caractere).width > larguraMaxima) {
          linhas.push(atual);
          atual = '';
        }
        atual += caractere;
      }
    }
  }
  return [...linhas, atual];
}

export function encurtar(ctx: MedidorTexto, texto: string, larguraMaxima: number): string {
  if (ctx.measureText(texto).width <= larguraMaxima) return texto;
  const caracteres = Array.from(texto);
  while (caracteres.length && ctx.measureText(`${caracteres.join('')}…`).width > larguraMaxima) {
    caracteres.pop();
  }
  return `${caracteres.join('')}…`;
}
