import { Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import { renderRotatedPreviewDataUrl } from './ocrEngine';
import { LoadedDocument } from './ocrTypes';

function getBaseName(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildUnifiedPageText(doc: LoadedDocument): string {
  if (doc.pages.length <= 1) {
    return doc.pages[0]?.text || '';
  }
  return doc.pages
    .map((p) => `--- Página ${p.pageNumber} ---\n${p.text || '(Sin texto reconocido en esta página)'}`)
    .join('\n\n');
}

export function exportAsTxt(doc: LoadedDocument): void {
  const content = buildUnifiedPageText(doc);
  const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${getBaseName(doc.name)}_ocr.txt`);
}

export async function exportAsDocx(doc: LoadedDocument): Promise<void> {
  const children: Paragraph[] = [];

  doc.pages.forEach((page, pageIdx) => {
    if (doc.pages.length > 1) {
      children.push(
        new Paragraph({
          text: `Página ${page.pageNumber}`,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: pageIdx === 0 ? 0 : 120, after: 160 },
        }),
      );
    }

    const rawText = (page.text || '').trim();
    const paragraphs = rawText ? rawText.split(/\n{2,}/) : ['(Sin texto reconocido)'];

    paragraphs.forEach((paraText) => {
      const lines = paraText.split('\n');
      const runs: TextRun[] = [];
      lines.forEach((line, lineIdx) => {
        if (lineIdx > 0) {
          runs.push(new TextRun({ break: 1 }));
        }
        runs.push(
          new TextRun({
            text: line,
            font: 'Segoe UI',
            size: 22, // 11pt
          }),
        );
      });
      children.push(
        new Paragraph({
          children: runs,
          spacing: { after: 160, line: 276 },
        }),
      );
    });

    if (pageIdx < doc.pages.length - 1) {
      children.push(
        new Paragraph({
          children: [new PageBreak()],
        }),
      );
    }
  });

  const wordDoc = new Document({
    creator: 'OCR STUDIO',
    title: `${getBaseName(doc.name)} - Texto OCR`,
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerDownload(blob, `${getBaseName(doc.name)}_ocr.docx`);
}

export function exportAsTextPdf(doc: LoadedDocument): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 18;
  const marginTop = 22;
  const marginBottom = 18;
  const usableW = pageW - marginX * 2;
  const lineHeight = 5.4;

  doc.pages.forEach((page, pageIndex) => {
    if (pageIndex > 0) pdf.addPage();

    let cursorY = marginTop;

    const drawHeader = (continuation = false) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(71, 85, 105);
      const label = doc.pages.length > 1
        ? `OCR STUDIO — ${doc.name} (Página ${page.pageNumber} de ${doc.pages.length}${continuation ? ' · cont.' : ''})`
        : `OCR STUDIO — ${doc.name}${continuation ? ' (cont.)' : ''}`;
      pdf.text(label, marginX, 13);
      pdf.setDrawColor(203, 213, 225);
      pdf.line(marginX, 15.5, pageW - marginX, 15.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5);
      pdf.setTextColor(15, 23, 42);
    };

    drawHeader(false);

    const content = (page.text || '').trim() || '(Sin texto reconocido en esta página)';
    const paragraphs = content.split(/\n{2,}/);

    for (const para of paragraphs) {
      const hardLines = para.split('\n');
      for (const rawLine of hardLines) {
        const wrapped = pdf.splitTextToSize(rawLine || ' ', usableW) as string[];
        for (const wLine of wrapped) {
          if (cursorY + lineHeight > pageH - marginBottom) {
            pdf.addPage();
            cursorY = marginTop;
            drawHeader(true);
          }
          pdf.text(wLine, marginX, cursorY);
          cursorY += lineHeight;
        }
      }
      cursorY += 3;
    }
  });

  pdf.save(`${getBaseName(doc.name)}_texto.pdf`);
}

/**
 * Generates a Searchable PDF where each page contains the original rendered
 * page image plus an invisible, selectable OCR text layer positioned at word coordinates.
 */
export async function exportAsSearchableOcrPdf(doc: LoadedDocument): Promise<void> {
  if (!doc.pages.length) return;

  let pdf: jsPDF | null = null;

  for (let i = 0; i < doc.pages.length; i += 1) {
    const page = doc.pages[i];
    const preview = await renderRotatedPreviewDataUrl(page);

    // Convert pixels to PDF points using a comfortable max dimension while keeping exact aspect ratio
    const pxW = preview.width || 1000;
    const pxH = preview.height || 1400;
    const ptPerPx = 595.28 / pxW; // Fit standard A4 width in points while keeping exact aspect
    const pageW = Math.round(pxW * ptPerPx);
    const pageH = Math.round(pxH * ptPerPx);
    const orientation = pageW >= pageH ? 'landscape' : 'portrait';

    if (!pdf) {
      pdf = new jsPDF({
        orientation,
        unit: 'pt',
        format: [pageW, pageH],
        compress: true,
      });
    } else {
      pdf.addPage([pageW, pageH], orientation);
    }

    // Compress page image as high-quality JPEG for balanced PDF size
    const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo preparar la imagen de la página para PDF OCR.'));
      img.src = preview.dataUrl;
    });
    const offscreen = document.createElement('canvas');
    offscreen.width = pxW;
    offscreen.height = pxH;
    const ctx = offscreen.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pxW, pxH);
      ctx.drawImage(imgEl, 0, 0, pxW, pxH);
      const jpegData = offscreen.toDataURL('image/jpeg', 0.88);
      pdf.addImage(jpegData, 'JPEG', 0, 0, pageW, pageH);
    } else {
      pdf.addImage(preview.dataUrl, 'PNG', 0, 0, pageW, pageH);
    }

    // Embed invisible selectable text layer from OCR word bounding boxes
    pdf.setFont('helvetica', 'normal');
    if (page.words.length > 0 && page.ocrCanvasWidth > 0 && page.ocrCanvasHeight > 0) {
      const scaleX = pageW / page.ocrCanvasWidth;
      const scaleY = pageH / page.ocrCanvasHeight;

      for (const word of page.words) {
        const x = word.bbox.x0 * scaleX;
        const boxHeight = Math.max(6, (word.bbox.y1 - word.bbox.y0) * scaleY);
        const baselineY = word.bbox.y1 * scaleY - boxHeight * 0.15;
        const fontSize = Math.max(5, Math.min(72, boxHeight * 0.88));
        pdf.setFontSize(fontSize);
        pdf.text(word.text, x, baselineY, { renderingMode: 'invisible' });
      }
    } else if (page.text.trim()) {
      // Fallback: embed edited page text invisibly across page if words weren't captured
      pdf.setFontSize(10);
      const wrapped = pdf.splitTextToSize(page.text.trim(), pageW - 48) as string[];
      let y = 36;
      for (const line of wrapped) {
        if (y > pageH - 24) break;
        pdf.text(line, 24, y, { renderingMode: 'invisible' });
        y += 13;
      }
    }
  }

  if (pdf) {
    pdf.save(`${getBaseName(doc.name)}_ocr_buscable.pdf`);
  }
}
