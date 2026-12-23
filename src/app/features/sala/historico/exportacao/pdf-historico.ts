import { formatarCodigoSala } from '@domain/sala/codigo-sala';
import { Rodada, Sala } from '@domain/sala/sala.model';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { baixarArquivo, dataParaArquivo, formatarDataHora } from './baixar-arquivo';

type Cor = [number, number, number];

const MARCA: Cor = [63, 81, 181];
const NEVOA: Cor = [232, 234, 246];
const TEXTO: Cor = [29, 33, 66];
const TEXTO_SUAVE: Cor = [90, 96, 133];

const MARGEM = 20;
const ALTURA_LINHA = 5.5;

export async function baixarPdf(rodadas: readonly Rodada[], sala: Sala): Promise<void> {
  baixarArquivo(gerarPdf(rodadas, sala).output('blob'), `squad-poker-historico-${dataParaArquivo(new Date())}.pdf`);
}

export function gerarPdf(rodadas: readonly Rodada[], sala: Sala): jsPDF {
  const pdf = new jsPDF();
  const largura = pdf.internal.pageSize.getWidth();
  const altura = pdf.internal.pageSize.getHeight();

  pdf.setFillColor(...MARCA).rect(0, 0, largura, 30, 'F');
  pdf.setTextColor(255).setFontSize(18).text('Squad Poker', MARGEM, 14);
  pdf.setFontSize(10).text(`Histórico da sala ${formatarCodigoSala(sala.codigo)}`, MARGEM, 22);
  pdf.text(`Exportado em ${formatarDataHora(new Date())}`, largura - MARGEM, 22, { align: 'right' });

  let y = 44;
  for (const rodada of rodadas) {
    const descricao: string[] = pdf.setFontSize(12).splitTextToSize(paraPdf(rodada.descricao), largura - MARGEM * 2);

    // O título não fica sozinho no fim da página: vai junto com o começo da tabela.
    if (y + descricao.length * ALTURA_LINHA + 40 > altura - MARGEM) {
      pdf.addPage();
      y = MARGEM;
    }

    pdf.setFontSize(9).setTextColor(...TEXTO_SUAVE);
    pdf.text(`Rodada ${rodada.numero}`, MARGEM, y);
    pdf.text(formatarDataHora(rodada.encerradaEm), largura - MARGEM, y, { align: 'right' });
    y += 6;

    pdf
      .setFontSize(12)
      .setTextColor(...TEXTO)
      .text(descricao, MARGEM, y);
    y += descricao.length * ALTURA_LINHA + 1;

    pdf.setTextColor(...MARCA).text(`Pontuação final: ${paraPdf(rodada.pontuacaoFinal) || '-'}`, MARGEM, y);

    autoTable(pdf, {
      startY: y + 4,
      head: [['Participante', 'Voto']],
      body: rodada.votos.map(({ participanteId, nome, valor }) => [
        participanteId === sala.donoId ? `${paraPdf(nome)} (moderador)` : paraPdf(nome),
        paraPdf(valor),
      ]),
      theme: 'plain',
      margin: { left: MARGEM, right: MARGEM, bottom: MARGEM },
      styles: { cellPadding: 3, fontSize: 10, textColor: TEXTO },
      headStyles: { fillColor: NEVOA, textColor: MARCA },
      columnStyles: { 1: { cellWidth: 30, halign: 'center' } },
      didParseCell: ({ section, column, cell }) => {
        if (section === 'head' && column.index === 1) cell.styles.halign = 'center';
      },
      didDrawPage: ({ cursor }) => {
        y = (cursor?.y ?? y) + 14;
      },
    });
  }

  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf
      .setPage(pagina)
      .setFontSize(8)
      .setTextColor(...TEXTO_SUAVE);
    pdf.text(`Página ${pagina} de ${paginas}`, largura - MARGEM, altura - 10, { align: 'right' });
  }
  return pdf;
}

/** As fontes padrão do PDF só têm letras latinas: a carta de pausa vira texto e os demais emojis saem. */
export function paraPdf(texto: string): string {
  return texto
    .replaceAll('☕', 'Café')
    .replace(/[^\u0020-\u007e\u00a0-\u00ff–—‘’“”•…€]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}
