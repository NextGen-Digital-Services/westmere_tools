/**
 * Office conversions & OCR (lazy-loaded):
 * - PDF to Word (.docx via `docx`, optional OCR via `tesseract.js` for eng/hin/urd)
 * - Word to PDF (DOCX only; rejects old .doc OLE files cleanly)
 */
import { openPdfJs, renderPageToCanvas, extractPageTextLines } from './pdfjsLoader';

export function checkDocxSignature(bytes, filename = '') {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const lower = String(filename || '').toLowerCase();
  // Old binary .doc OLE compound file header: D0 CF 11 E0 A1 B1 1A E1
  if (
    view.length >= 4 &&
    view[0] === 0xd0 &&
    view[1] === 0xcf &&
    view[2] === 0x11 &&
    view[3] === 0xe0
  ) {
    return {
      ok: false,
      error: 'Legacy binary .doc files are not supported in the browser. Resave as .docx in Word or LibreOffice and upload again.',
    };
  }
  // .docx is a ZIP archive starting with PK\x03\x04
  const isZip = view.length >= 4 && view[0] === 0x50 && view[1] === 0x4b && view[2] === 0x03 && view[3] === 0x04;
  if (!isZip) {
    return {
      ok: false,
      error: lower.endsWith('.doc')
        ? 'Legacy .doc format is not supported. Please convert to .docx first.'
        : 'This file is not a valid .docx archive.',
    };
  }
  return { ok: true };
}

export async function pdfToWord(inputBytes, { useOcr = false, ocrLang = 'eng', onProgress, signal } = {}) {
  const [{ Document, Packer, Paragraph, HeadingLevel, TextRun, PageBreak }, pdfDoc] = await Promise.all([
    import('docx'),
    openPdfJs(inputBytes),
  ]);

  let ocrWorker = null;
  const total = pdfDoc.numPages;
  const children = [];
  let ocrUsedPages = 0;

  try {
    for (let p = 1; p <= total; p++) {
      if (signal?.aborted) throw new DOMException('Cancelled.', 'AbortError');
      onProgress?.({ percent: Math.round(((p - 1) / total) * 90), message: `Reading page ${p}/${total}…` });

      const { lines, hasText } = await extractPageTextLines(pdfDoc, p);
      let pageLines = lines;

      if (!hasText && useOcr) {
        if (!ocrWorker) {
          onProgress?.({ percent: Math.round(((p - 1) / total) * 90), message: `Loading Tesseract OCR (${ocrLang})…` });
          const Tesseract = await import('tesseract.js');
          ocrWorker = await Tesseract.createWorker(ocrLang);
        }
        onProgress?.({ percent: Math.round(((p - 1) / total) * 90), message: `Running OCR on page ${p}/${total}…` });
        const { canvas } = await renderPageToCanvas(pdfDoc, p, { dpi: 180 });
        const res = await ocrWorker.recognize(canvas);
        canvas.width = 0;
        canvas.height = 0;
        const ocrLines = String(res?.data?.text || '')
          .split(/\r?\n/)
          .map((t) => t.trim())
          .filter(Boolean)
          .map((text) => ({ text, fontSize: 12 }));
        pageLines = ocrLines;
        ocrUsedPages++;
      }

      if (pageLines.length === 0) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `[Page ${p}: no extractable text — enable OCR for scanned pages.]`, italics: true })],
          })
        );
      } else {
        for (const line of pageLines) {
          if (line.fontSize >= 18) {
            children.push(new Paragraph({ text: line.text, heading: HeadingLevel.HEADING_1 }));
          } else if (line.fontSize >= 14.5) {
            children.push(new Paragraph({ text: line.text, heading: HeadingLevel.HEADING_2 }));
          } else {
            children.push(new Paragraph({ text: line.text }));
          }
        }
      }

      if (p < total) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
    }

    onProgress?.({ percent: 95, message: 'Packaging .docx file…' });
    const doc = new Document({
      sections: [{ properties: {}, children }],
    });
    const blob = await Packer.toBlob(doc);
    return {
      blob,
      bytes: new Uint8Array(await blob.arrayBuffer()),
      pageCount: total,
      ocrUsedPages,
    };
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate().catch(() => {});
    }
  }
}

export async function renderDocxContainerToPdf(containerEl) {
  const [{ default: html2canvas }, { PDFDocument }] = await Promise.all([
    import('html2canvas'),
    import('pdf-lib'),
  ]);
  const A4_W = 595.28;
  const A4_H = 841.89;
  const sections = [...containerEl.querySelectorAll('section.docx')];
  const targets = sections.length > 0 ? sections : [containerEl];

  const pdfDoc = await PDFDocument.create();
  for (const el of targets) {
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#FFFFFF', logging: false });
    const pngBytes = await (await fetch(canvas.toDataURL('image/png'))).arrayBuffer();
    const img = await pdfDoc.embedPng(pngBytes);
    const scale = Math.min(A4_W / img.width, A4_H / img.height);
    const page = pdfDoc.addPage([A4_W, A4_H]);
    page.drawImage(img, {
      x: (A4_W - img.width * scale) / 2,
      y: A4_H - img.height * scale,
      width: img.width * scale,
      height: img.height * scale,
    });
    canvas.width = 0;
    canvas.height = 0;
  }
  return new Blob([await pdfDoc.save()], { type: 'application/pdf' });
}
