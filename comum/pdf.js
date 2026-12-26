/* ==========================================================================
   BASE COMUM DOS PDFs (jsPDF)
   Cabeçalho, rodapé, seções, grades, tabelas, assinaturas e download.
   ========================================================================== */

const COLOR_NAVY = [23, 38, 77];
const COLOR_ORANGE = [240, 122, 10];
const COLOR_GRAY = [90, 98, 112];

/**
 * Cria um documento A4 com os blocos usados pelos emissores.
 * A posição vertical atual fica em "pdf.y" e pode ser ajustada pela página.
 * @param {number} scale - Fator de escala de fontes e espaçamentos.
 */
function createPDF(scale) {
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 14, CW = W - 2 * M;

  const pdf = {
    doc, W, M, CW,
    y: 0,

    /** Avança a posição vertical, proporcional à escala */
    space(mm) {
      pdf.y += mm * scale;
    },

    /** Cria nova página se o conteúdo ultrapassar a área útil */
    checkOverflow(height) {
      if (pdf.y + height > 272) {
        doc.addPage();
        pdf.y = 28;
      }
    },

    /** Faixa superior com a logo e a identificação do documento */
    header(logoBase64, title, subtitle) {
      doc.setFillColor(...COLOR_NAVY);
      doc.rect(0, 0, W, 23, 'F');
      doc.setFillColor(...COLOR_ORANGE);
      doc.rect(0, 23, W, 1.2, 'F');

      if (logoBase64) {
        try {
          // Ajusta a logo à área de 46 x 17 mm mantendo a proporção, centralizada na faixa de 23 mm
          const { width, height } = doc.getImageProperties(logoBase64);
          const ratio = Math.min(46 / width, 17 / height);
          const logoW = width * ratio;
          const logoH = height * ratio;
          doc.addImage(logoBase64, 'PNG', M, (23 - logoH) / 2, logoW, logoH, undefined, 'FAST');
        } catch (e) {
          console.warn('Não foi possível inserir a imagem no PDF:', e);
        }
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text(title, W - M, 10, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.text(subtitle, W - M, 15.5, { align: 'right' });

      pdf.y = 33;
    },

    /** Título principal do documento, com subtítulo opcional */
    title(text, subtitle) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5 * scale);
      doc.setTextColor(...COLOR_NAVY);
      doc.text(text, W / 2, pdf.y, { align: 'center' });

      if (subtitle) {
        doc.setFontSize(8.5 * scale);
        doc.setTextColor(...COLOR_ORANGE);
        doc.text(subtitle, W / 2, pdf.y + 4.5 * scale, { align: 'center' });
      }
      pdf.space(7.5);
    },

    /** Barra de título de seção */
    bar(text) {
      pdf.checkOverflow(9.5 * scale);
      doc.setFillColor(...COLOR_NAVY);
      doc.rect(M, pdf.y, CW, 5.8 * scale, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8 * scale);
      doc.setTextColor(255, 255, 255);
      doc.text(text, M + 2.5, pdf.y + 4.1 * scale);
      pdf.space(5.8);
    },

    /** Parágrafo com quebra automática de linha */
    paragraph(text, size = 8.8, gap = 1.8, style = 'normal', color = [40, 40, 40]) {
      size *= scale;
      gap *= scale;
      doc.setFont('helvetica', style);
      doc.setFontSize(size);
      doc.setTextColor(...color);

      const lines = doc.splitTextToSize(text, CW);
      pdf.checkOverflow(lines.length * size * 0.38 + gap);
      doc.text(lines, M, pdf.y + 3 * scale);
      pdf.y += lines.length * size * 0.38 + gap;
    },

    /** Grade de campos [rótulo, valor, peso] lado a lado. Textos longos nunca são cortados. */
    grid(items) {
      const totalWeight = items.reduce((acc, item) => acc + (item[2] || 1), 0);
      doc.setFont('helvetica', 'normal');

      // Reduz a fonte até caber em 2 linhas e, se não couber, aumenta a altura da linha
      const cells = items.map(([label, value, weight = 1]) => {
        const colWidth = (CW * weight) / totalWeight;
        const fitLines = (size) => {
          doc.setFontSize(size * scale);
          return doc.splitTextToSize(value || '', colWidth - 4);
        };

        let size = 9.5;
        let lines = fitLines(size);
        if (lines.length > 1) {
          size = 7.8;
          lines = fitLines(size);
          while (lines.length > 2 && size > 6) {
            size = Math.max(6, size - 0.3);
            lines = fitLines(size);
          }
        }
        return { label, colWidth, size, lines };
      });

      const maxLines = Math.max(...cells.map((cell) => cell.lines.length));
      const height = (10.2 + Math.max(0, maxLines - 2) * 2.5) * scale;
      pdf.checkOverflow(height);

      let x = M;
      cells.forEach(({ label, colWidth, size, lines }) => {
        doc.setDrawColor(190, 198, 215);
        doc.setFillColor(245, 247, 251);
        doc.rect(x, pdf.y, colWidth, height, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5 * scale);
        doc.setTextColor(...COLOR_NAVY);
        doc.text(label, x + 2, pdf.y + 3.2 * scale);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(size * scale);
        doc.setTextColor(25, 25, 25);
        doc.text(lines, x + 2, pdf.y + (lines.length > 1 ? 6.2 : 7.8) * scale);
        x += colWidth;
      });
      pdf.y += height;
    },

    /** Linha de tabela com células [texto, peso]. Textos longos quebram em mais linhas. */
    tableRow(items, isHeader = false) {
      const totalWeight = items.reduce((acc, item) => acc + (item[1] || 1), 0);
      doc.setFont('helvetica', isHeader ? 'bold' : 'normal');

      const cells = items.map(([text, weight = 1]) => {
        const colWidth = (CW * weight) / totalWeight;
        const fitLines = (size) => {
          doc.setFontSize(size * scale);
          return doc.splitTextToSize(text || '', colWidth - 4);
        };

        let size = isHeader ? 7 : 8.5;
        let lines = fitLines(size);
        while (lines.length > 1 && size > 7) {
          size = Math.max(7, size - 0.3);
          lines = fitLines(size);
        }
        return { colWidth, size, lines };
      });

      const maxLines = Math.max(...cells.map((cell) => cell.lines.length));
      const height = ((isHeader ? 6 : 8.5) + Math.max(0, maxLines - 2) * 2.9) * scale;
      pdf.checkOverflow(height);

      let x = M;
      cells.forEach(({ colWidth, size, lines }) => {
        doc.setDrawColor(190, 198, 215);
        doc.setFillColor(...(isHeader ? [230, 235, 245] : [255, 255, 255]));
        doc.rect(x, pdf.y, colWidth, height, 'FD');

        doc.setFontSize(size * scale);
        doc.setTextColor(...(isHeader ? COLOR_NAVY : [25, 25, 25]));
        const baseline = isHeader ? 4 : (lines.length > 1 ? 3.7 : 5.5);
        doc.text(lines, x + 2, pdf.y + baseline * scale);
        x += colWidth;
      });
      pdf.y += height;
    },

    /**
     * Caixa pontilhada reservada para a assinatura gov.br.
     * @param {string} label - Texto indicativo.
     * @param {string[]} [signer] - Linhas de identificação de quem assina (nome, documento).
     */
    govBox(label, signer = []) {
      const height = (signer.length ? 22 : 18) * scale;
      pdf.checkOverflow(height + 2);
      const middle = pdf.y + height / 2;

      doc.setDrawColor(...COLOR_GRAY);
      doc.setLineDashPattern([1.5, 1.5], 0);
      doc.rect(M, pdf.y + 0.5 * scale, CW, height);
      doc.setLineDashPattern([], 0);

      doc.setFont('helvetica', 'italic');
      doc.setFontSize((signer.length ? 8.5 : 8.2) * scale);
      doc.setTextColor(...COLOR_GRAY);
      doc.text(label, W / 2, middle + (signer.length ? -1.5 : 0.5), { align: 'center' });

      doc.setFont('helvetica', 'bold');
      signer.forEach((line, i) => {
        // Reduz a fonte se o texto for mais largo que a caixa
        const size = 8.5 * scale;
        doc.setFontSize(size);
        const width = doc.getTextWidth(line);
        if (width > CW - 6) doc.setFontSize(size * (CW - 6) / width);
        doc.text(line, W / 2, middle + 2.5 + i * 4, { align: 'center' });
      });

      pdf.y += height + (signer.length ? 3.5 : 2.5) * scale;
    },

    /** Duas linhas para assinatura manual: [[título, legenda], [título, legenda]] */
    signatures(blocks) {
      pdf.space(12);
      pdf.checkOverflow(12);

      const colWidth = (CW - 10) / 2;
      doc.setDrawColor(...COLOR_NAVY);
      doc.setLineWidth(0.3);

      blocks.forEach(([title, subtitle], i) => {
        const x = M + i * (colWidth + 10);
        doc.line(x, pdf.y, x + colWidth, pdf.y);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8 * scale);
        doc.setTextColor(...COLOR_NAVY);
        doc.text(title, x + colWidth / 2, pdf.y + 3.5 * scale, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5 * scale);
        doc.setTextColor(...COLOR_GRAY);
        doc.text(subtitle, x + colWidth / 2, pdf.y + 7.0 * scale, { align: 'center' });
      });
    },

    /** Rodapé com numeração em todas as páginas. Deve ser o último bloco do documento. */
    footer(left, right) {
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setDrawColor(...COLOR_ORANGE);
        doc.setLineWidth(0.4);
        doc.line(M, 283, W - M, 283);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.0);
        doc.setTextColor(...COLOR_GRAY);
        doc.text(left, M, 287);
        doc.text(`${right}   ${i}/${totalPages}`, W - M, 287, { align: 'right' });
      }
    }
  };

  return pdf;
}

/**
 * Ajusta a escala para que o PDF ocupe uma única página A4 (mínimo de 0.60).
 * As tentativas são feitas sem a logo, que não afeta a paginação, para agilizar a geração.
 * @param {(scale: number, logoBase64: string|null) => jsPDF} build - Monta o documento da página.
 */
function buildAutoFitPDF(build, logoBase64) {
  for (let k = 1.15; k >= 0.60; k -= 0.01) {
    if (build(k, null).getNumberOfPages() === 1) return build(k, logoBase64);
  }
  return build(0.60, logoBase64);
}

// Evita arquivos duplicados quando o botão recebe cliques seguidos
let isGenerating = false;

/**
 * Gera o PDF e inicia o download, informando o resultado na página.
 * @param {{ build: Function, filename: string, success: string }} options
 */
async function downloadPDF({ build, filename, success }) {
  if (isGenerating) return;

  // Cancela se a biblioteca de PDF não foi carregada (sem internet ou CDN bloqueado)
  if (!window.jspdf) {
    setStatus('Não foi possível carregar o gerador de PDF. Verifique a conexão com a internet e recarregue a página.', 'err');
    return;
  }

  isGenerating = true;
  try {
    setStatus('Gerando PDF...');

    // Logo embutida em assets/logo-base64.js
    const logoBase64 = typeof LOGO_BASE64 === 'string' ? LOGO_BASE64 : null;
    if (!logoBase64) console.warn('assets/logo-base64.js não foi carregado. Gerando sem logo.');

    const doc = buildAutoFitPDF(build, logoBase64);

    // Suporte para download em ambientes integrados (API Claude / Custom SDKs)
    let downloadsAPI = null;
    try {
      if (typeof claude !== 'undefined' && claude.use) downloadsAPI = await claude.use('downloads');
    } catch (e) {
      console.warn('API de downloads indisponível. Usando o download do navegador.', e);
    }

    if (downloadsAPI) {
      await downloadsAPI.save({ filename, data: doc.output('blob') });
    } else {
      doc.save(filename);
    }
    setStatus(success, 'ok');
  } catch (err) {
    setStatus(
      err && err.code === 'declined'
        ? 'Download cancelado.'
        : `Não foi possível gerar o PDF: ${(err && err.message) || err}`,
      'err'
    );
  } finally {
    setTimeout(() => (isGenerating = false), 1000);
  }
}
