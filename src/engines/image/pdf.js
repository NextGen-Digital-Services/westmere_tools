import { PDFDocument } from 'pdf-lib';
import { fileToCanvas, canvasToBlob, releaseCanvas } from '../../utils/image';
import { checkAbort, stripExtension } from '../../utils/format';

// Points at 72 DPI
const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

export async function runJpgToPdf(files, options = {}, onProgress, signal) {
  if (!files.length) throw new Error('Add at least one image to create a PDF.');

  onProgress?.({ percent: 5, message: 'Loading PDF builder…' });
  const pdfDoc = await PDFDocument.create();
  const pageSizeMode = options.pageSize || 'a4';
  const orientation = options.orientation || 'auto';
  const margin = Math.max(0, Math.min(96, Number(options.margin) || 0));

  for (let i = 0; i < files.length; i++) {
    checkAbort(signal);
    const file = files[i];
    onProgress?.({
      percent: Math.round(10 + (i / files.length) * 80),
      message: `Adding page ${i + 1} of ${files.length}: ${file.name}…`,
    });

    let embeddedImg;
    const type = (file.type || '').toLowerCase();
    const isJpeg = type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
    const isPng = type === 'image/png' || /\.png$/i.test(file.name);

    if (isJpeg) {
      const bytes = await file.arrayBuffer();
      embeddedImg = await pdfDoc.embedJpg(bytes);
    } else if (isPng) {
      const bytes = await file.arrayBuffer();
      embeddedImg = await pdfDoc.embedPng(bytes);
    } else {
      // Convert WebP/AVIF to PNG via canvas first
      let canvas = null;
      try {
        canvas = await fileToCanvas(file);
        const pngBlob = await canvasToBlob(canvas, 'image/png', 1);
        const bytes = await pngBlob.arrayBuffer();
        embeddedImg = await pdfDoc.embedPng(bytes);
      } finally {
        releaseCanvas(canvas);
      }
    }

    const imgW = embeddedImg.width;
    const imgH = embeddedImg.height;

    let pageW;
    let pageH;

    if (pageSizeMode === 'fit') {
      pageW = imgW + margin * 2;
      pageH = imgH + margin * 2;
    } else {
      const [baseW, baseH] = PAGE_SIZES[pageSizeMode] || PAGE_SIZES.a4;
      const isLandscape =
        orientation === 'landscape' || (orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? baseH : baseW;
      pageH = isLandscape ? baseW : baseH;
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - margin * 2);
    const availH = Math.max(10, pageH - margin * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH });
  }

  checkAbort(signal);
  onProgress?.({ percent: 94, message: 'Saving PDF document…' });
  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });

  const outName =
    files.length === 1
      ? `${stripExtension(files[0].name)}.pdf`
      : `westmere-images-${files.length}-pages.pdf`;

  return [
    {
      ok: true,
      sourceName: files.length === 1 ? files[0].name : `${files.length} images`,
      sourceSize: files.reduce((s, f) => s + f.size, 0),
      name: outName,
      blob,
      size: blob.size,
      width: files.length,
      height: null,
      dimensionLabel: `${files.length} ${files.length === 1 ? 'page' : 'pages'}`,
      mime: 'application/pdf',
    },
  ];
}
