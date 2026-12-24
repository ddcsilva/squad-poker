import { formatarCodigoSala } from '@domain/sala/codigo-sala';
import { linhasDoAjuste } from '@domain/sala/pontuacao';
import { Rodada, Sala } from '@domain/sala/sala.model';
import { somarPontuacoes } from '@domain/sala/votacao';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { baixarArquivo, dataParaArquivo, formatarDataHora } from './baixar-arquivo';
import { carregarMarca, COR } from './identidade';

const MARGEM = 20;
const ALTURA_LINHA = 5.5;

export async function baixarPdf(
  rodadas: readonly Rodada[],
  sala: Sala,
  aRefinar: readonly string[] = []
): Promise<void> {
  const pdf = gerarPdf(rodadas, sala, await carregarMarca(), aRefinar);
  baixarArquivo(pdf.output('blob'), `squad-poker-historico-${dataParaArquivo(new Date())}.pdf`);
}

export function gerarPdf(
  rodadas: readonly Rodada[],
  sala: Sala,
  marca?: HTMLCanvasElement,
  aRefinar: readonly string[] = []
): jsPDF {
  const pdf = new jsPDF();
  const largura = pdf.internal.pageSize.getWidth();
  const altura = pdf.internal.pageSize.getHeight();

  const soma = somarPontuacoes(rodadas.map(rodada => rodada.pontuacaoFinal));
  const qtd = `${rodadas.length} ${rodadas.length === 1 ? 'rodada' : 'rodadas'}`;
  const resumoSessao = soma.consideradas > 0 ? `${qtd} • Total: ${soma.formatado} pts` : qtd;

  pdf.setFillColor(COR.fundo).rect(0, 0, largura, 32, 'F');
  if (marca) pdf.addImage(marca, 'PNG', MARGEM, 6.5, 10, 9.5, undefined, 'FAST');
  pdf
    .setTextColor(COR.texto)
    .setFont('helvetica', 'bold')
    .setFontSize(18)
    .text('Squad Poker', MARGEM + (marca ? 12 : 0), 14);
  pdf
    .setTextColor(COR.textoSuave)
    .setFont('helvetica', 'normal')
    .setFontSize(10)
    .text(`Histórico da sala ${formatarCodigoSala(sala.codigo)}`, MARGEM, 22);
  pdf.text(`Exportado em ${formatarDataHora(new Date())}`, largura - MARGEM, 22, { align: 'right' });
  pdf.setFontSize(9).text(resumoSessao, MARGEM, 27.5);

  let y = 45;
  for (const rodada of rodadas) {
    const descricao: string[] = pdf.setFontSize(12).splitTextToSize(paraPdf(rodada.descricao), largura - MARGEM * 2);

    const ajuste: string[] = linhasDoAjuste(rodada).flatMap(linha =>
      pdf.setFontSize(10).splitTextToSize(paraPdf(linha), largura - MARGEM * 2)
    );
    // O título não fica sozinho no fim da página: vai junto com o começo da tabela.
    if (y + (descricao.length + ajuste.length) * ALTURA_LINHA + 40 > altura - MARGEM) {
      pdf.addPage();
      y = MARGEM;
    }

    pdf.setFontSize(9).setTextColor(COR.textoSuave);
    pdf.text(`Rodada ${rodada.numero}`, MARGEM, y);
    pdf.text(formatarDataHora(rodada.encerradaEm), largura - MARGEM, y, { align: 'right' });
    y += 6;

    pdf.setFontSize(12).setTextColor(COR.texto).text(descricao, MARGEM, y);
    y += descricao.length * ALTURA_LINHA + 1;

    pdf.setTextColor(COR.marca).text(`Pontuação final: ${paraPdf(rodada.pontuacaoFinal) || '-'}`, MARGEM, y);

    if (ajuste.length) {
      pdf
        .setFontSize(10)
        .setTextColor(COR.textoSuave)
        .text(ajuste, MARGEM, y + ALTURA_LINHA);
      y += ajuste.length * ALTURA_LINHA;
    }

    if (!rodada.votos.length) {
      pdf.setFontSize(10).setTextColor(COR.textoSuave);
      pdf.text('Nenhum voto registrado nesta rodada.', MARGEM, y + 8);
      y += 20;
      continue;
    }

    autoTable(pdf, {
      startY: y + 4,
      head: [['Participante', 'Voto']],
      body: rodada.votos.map(({ participanteId, nome, valor }) => {
        const nomeSeguro = paraPdf(nome) || 'Participante';
        return [participanteId === sala.donoId ? `${nomeSeguro} (moderador)` : nomeSeguro, paraPdf(valor)];
      }),
      theme: 'plain',
      margin: { left: MARGEM, right: MARGEM, bottom: MARGEM },
      styles: { cellPadding: 3, fontSize: 10, textColor: COR.texto },
      headStyles: { fillColor: COR.nevoa, textColor: COR.marca },
      columnStyles: { 1: { cellWidth: 30, halign: 'center' } },
      didParseCell: ({ section, column, cell }) => {
        if (section === 'head' && column.index === 1) cell.styles.halign = 'center';
      },
      didDrawPage: ({ cursor }) => {
        y = (cursor?.y ?? y) + 14;
      },
    });
  }

  if (aRefinar.length) {
    if (y + 32 > altura - MARGEM) {
      pdf.addPage();
      y = MARGEM;
    }
    autoTable(pdf, {
      startY: y,
      head: [['A refinar']],
      body: aRefinar.map(titulo => [paraPdf(titulo) || 'História sem título legível']),
      rowPageBreak: 'avoid',
      theme: 'plain',
      margin: MARGEM,
      styles: { cellPadding: 3, fontSize: 10, textColor: COR.texto },
      headStyles: { fillColor: COR.nevoa, textColor: COR.marca },
    });
  }

  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf.setPage(pagina).setFontSize(8).setTextColor(COR.textoSuave);
    pdf.text(`Página ${pagina} de ${paginas}`, largura - MARGEM, altura - 10, { align: 'right' });
  }
  return pdf;
}

/** As fontes padrão do PDF só têm letras latinas: a carta de pausa vira texto e os demais emojis saem. */
export function paraPdf(texto: string): string {
  return texto
    .normalize('NFC')
    .replaceAll('☕', 'Café')
    .replace(/[^\u0020-\u007e\u00a0-\u00ff–—‘’“”•…€]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}
