import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import {
  parsePageRanges,
  computeSplitGroups,
  formatRangeLabel,
  getEffectivePageBox,
  mapVisualPointToPdf,
  hasComplexScript,
  renderTextToPngBytes,
  buildZipBlob,
  hexToRgbUnit,
} from './pdfUtils';
import { openPdfJs, renderPageToCanvas } from './pdfjsLoader';
import { qpdfOptimize } from './qpdfEngine';

function ensureUint8(bytes) {
  return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
}

// 1. Merge PDF (multiple files, custom order, optional page range per file)
export async function mergePdfs(entries, onProgress) {
  if (!entries?.length) throw new Error('Add at least one PDF file to merge.');
  const merged = await PDFDocument.create();

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    onProgress?.({ percent: Math.round((i / entries.length) * 90), message: `Merging ${entry.name || `file ${i + 1}`}…` });
    const src = await PDFDocument.load(ensureUint8(entry.bytes), { ignoreEncryption: false });
    const total = src.getPageCount();
    let indices;
    if (entry.range && entry.range.trim()) {
      const parsed = parsePageRanges(entry.range, total);
      if (!parsed.ok) throw new Error(`${entry.name || 'File'}: ${parsed.error}`);
      indices = parsed.pages.map((p) => p - 1);
    } else {
      indices = Array.from({ length: total }, (_, k) => k);
    }
    const copied = await merged.copyPages(src, indices);
    copied.forEach((p) => merged.addPage(p));
  }

  onProgress?.({ percent: 95, message: 'Saving merged PDF…' });
  const out = await merged.save();
  return { bytes: new Uint8Array(out), pageCount: merged.getPageCount() };
}

// 2. Split PDF
export async function splitPdf(inputBytes, { mode = 'every-n', rangeStr = '', everyN = 3, baseName = 'document' }, onProgress) {
  const src = await PDFDocument.load(ensureUint8(inputBytes));
  const total = src.getPageCount();
  const groupRes = computeSplitGroups(total, mode, mode === 'ranges' ? rangeStr : everyN);
  if (!groupRes.ok) throw new Error(groupRes.error);

  const outputs = [];
  for (let i = 0; i < groupRes.groups.length; i++) {
    const pages = groupRes.groups[i];
    onProgress?.({ percent: Math.round((i / groupRes.groups.length) * 90), message: `Creating part ${i + 1}/${groupRes.groups.length}…` });
    const part = await PDFDocument.create();
    const copied = await part.copyPages(src, pages.map((p) => p - 1));
    copied.forEach((p) => part.addPage(p));
    const bytes = new Uint8Array(await part.save());
    outputs.push({
      name: `${baseName}_${formatRangeLabel(pages)}.pdf`,
      bytes,
      pages,
      pageCount: pages.length,
    });
  }

  const zipBlob = buildZipBlob(outputs);
  return { outputs, zipBlob };
}

// 3. Compress PDF (Lossless via qpdf OR Strong JPEG re-render)
export async function compressPdf(inputBytes, { mode = 'lossless', dpi = 120, quality = 68 } = {}, onProgress, signal) {
  const original = ensureUint8(inputBytes);
  let candidate;
  let note = '';

  if (mode === 'strong') {
    const pdfDoc = await openPdfJs(original);
    const outDoc = await PDFDocument.create();
    const total = pdfDoc.numPages;

    for (let p = 1; p <= total; p++) {
      if (signal?.aborted) throw new DOMException('Cancelled.', 'AbortError');
      onProgress?.({ percent: Math.round(((p - 1) / total) * 90), message: `Recompressing page ${p}/${total}…` });
      const { canvas, viewport } = await renderPageToCanvas(pdfDoc, p, { dpi });
      const jpgBlob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', Math.max(0.2, Math.min(0.95, quality / 100))));
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const img = await outDoc.embedJpg(jpgBytes);
      const pageW = viewport.width * (72 / dpi);
      const pageH = viewport.height * (72 / dpi);
      const pg = outDoc.addPage([pageW, pageH]);
      pg.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
      canvas.width = 0;
      canvas.height = 0;
    }
    candidate = new Uint8Array(await outDoc.save());
    note = 'Strong compression re-renders pages as JPEG images (selectable text & links removed).';
  } else {
    onProgress?.({ percent: 40, message: 'Running qpdf lossless compression…' });
    candidate = await qpdfOptimize(original);
    note = 'Lossless compression via qpdf WASM (text and links preserved).';
  }

  // Never return a larger file as "compressed"
  if (candidate.byteLength >= original.byteLength) {
    return {
      bytes: original,
      originalSize: original.byteLength,
      newSize: original.byteLength,
      keptOriginal: true,
      note: 'Output was not smaller than the original, so the original file was kept unchanged.',
    };
  }

  return {
    bytes: candidate,
    originalSize: original.byteLength,
    newSize: candidate.byteLength,
    keptOriginal: false,
    note,
  };
}

// 4. Rotate PDF (adds degrees to existing rotation)
export async function rotatePdf(inputBytes, { pageNums = null, addDegrees = 90 }) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes));
  const total = doc.getPageCount();
  const targets = pageNums?.length ? new Set(pageNums) : null;
  const delta = Number(addDegrees) || 0;

  for (let p = 1; p <= total; p++) {
    if (targets && !targets.has(p)) continue;
    const page = doc.getPage(p - 1);
    const current = page.getRotation?.().angle || 0;
    const next = (((current + delta) % 360) + 360) % 360;
    page.setRotation(degrees(next));
  }

  return { bytes: new Uint8Array(await doc.save()), pageCount: total };
}

// 5. Delete Pages (never allows deleting every page)
export async function deletePages(inputBytes, pageNumsToDelete) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes));
  const total = doc.getPageCount();
  const delSet = new Set(pageNumsToDelete.filter((p) => p >= 1 && p <= total));
  if (delSet.size === 0) throw new Error('Select at least one page to delete.');
  if (delSet.size >= total) throw new Error('Cannot delete every page. At least one page must remain.');

  // Remove highest index first so indices stay valid
  const sortedDesc = [...delSet].sort((a, b) => b - a);
  for (const p of sortedDesc) {
    doc.removePage(p - 1);
  }
  return { bytes: new Uint8Array(await doc.save()), pageCount: doc.getPageCount() };
}

// 6. Extract Pages (combined or separate ZIP)
export async function extractPages(inputBytes, { pageNums, combine = true, baseName = 'document' }) {
  const src = await PDFDocument.load(ensureUint8(inputBytes));
  const total = src.getPageCount();
  const valid = pageNums.filter((p) => p >= 1 && p <= total);
  if (!valid.length) throw new Error('Select at least one valid page to extract.');

  if (combine) {
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, valid.map((p) => p - 1));
    copied.forEach((p) => out.addPage(p));
    return {
      combined: true,
      name: `${baseName}_${formatRangeLabel(valid)}.pdf`,
      bytes: new Uint8Array(await out.save()),
      pageCount: valid.length,
    };
  }

  const outputs = [];
  for (const p of valid) {
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(src, [p - 1]);
    single.addPage(copied);
    outputs.push({ name: `${baseName}_p${p}.pdf`, bytes: new Uint8Array(await single.save()) });
  }
  return { combined: false, outputs, zipBlob: buildZipBlob(outputs) };
}

// 7. Reorder Pages
export async function reorderPages(inputBytes, order1Based) {
  const src = await PDFDocument.load(ensureUint8(inputBytes));
  const total = src.getPageCount();
  if (!order1Based?.length) throw new Error('Page order is empty.');
  const invalid = order1Based.find((p) => p < 1 || p > total);
  if (invalid) throw new Error(`Invalid page number ${invalid} in order.`);

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, order1Based.map((p) => p - 1));
  copied.forEach((p) => out.addPage(p));
  return { bytes: new Uint8Array(await out.save()), pageCount: out.getPageCount() };
}

// 8. PDF to JPG
export async function pdfToJpg(inputBytes, { pageNums = null, dpi = 150, quality = 88, baseName = 'document' }, onProgress, signal) {
  const pdfDoc = await openPdfJs(inputBytes);
  const total = pdfDoc.numPages;
  const targets = pageNums?.length ? pageNums.filter((p) => p >= 1 && p <= total) : Array.from({ length: total }, (_, i) => i + 1);
  if (!targets.length) throw new Error('Select at least one page to convert.');

  const outputs = [];
  for (let i = 0; i < targets.length; i++) {
    if (signal?.aborted) throw new DOMException('Cancelled.', 'AbortError');
    const p = targets[i];
    onProgress?.({ percent: Math.round((i / targets.length) * 92), message: `Rendering page ${p} (${i + 1}/${targets.length})…` });
    const { canvas } = await renderPageToCanvas(pdfDoc, p, { dpi });
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', Math.max(0.2, Math.min(1, quality / 100))));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    canvas.width = 0;
    canvas.height = 0;
    outputs.push({ name: `${baseName}_p${p}.jpg`, bytes, blob });
  }

  return { outputs, zipBlob: outputs.length > 1 ? buildZipBlob(outputs) : null };
}

// 9. PDF Watermark (text or image, CropBox + rotation aware, Hindi/Urdu canvas render)
export async function addWatermark(inputBytes, options = {}) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes));
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const total = doc.getPageCount();
  const {
    text = 'CONFIDENTIAL',
    imageBytes = null,
    imageMime = 'image/png',
    opacity = 0.25,
    rotation = -35,
    fontSize = 42,
    color = '#0B1F3A',
    position = 'center', // center | tiled | top-left | bottom-right
    pageNums = null,
  } = options;

  const targets = pageNums?.length ? new Set(pageNums) : null;
  const col = hexToRgbUnit(color);
  let complexPng = null;
  let embeddedImg = null;
  let usedCanvasForComplexScript = false;

  if (imageBytes) {
    embeddedImg = imageMime.includes('jpeg') || imageMime.includes('jpg')
      ? await doc.embedJpg(ensureUint8(imageBytes))
      : await doc.embedPng(ensureUint8(imageBytes));
  } else if (hasComplexScript(text)) {
    const png = await renderTextToPngBytes(text, { fontSize, color, fontWeight: 700, scale: 3 });
    complexPng = { img: await doc.embedPng(png.bytes), width: png.width, height: png.height };
    usedCanvasForComplexScript = true;
  }

  for (let p = 1; p <= total; p++) {
    if (targets && !targets.has(p)) continue;
    const page = doc.getPage(p - 1);
    const box = getEffectivePageBox(page);

    const drawPositions =
      position === 'tiled'
        ? [
            [box.displayW * 0.25, box.displayH * 0.25],
            [box.displayW * 0.75, box.displayH * 0.25],
            [box.displayW * 0.5, box.displayH * 0.5],
            [box.displayW * 0.25, box.displayH * 0.75],
            [box.displayW * 0.75, box.displayH * 0.75],
          ]
        : position === 'top-left'
        ? [[box.displayW * 0.22, box.displayH * 0.14]]
        : position === 'bottom-right'
        ? [[box.displayW * 0.78, box.displayH * 0.86]]
        : [[box.displayW * 0.5, box.displayH * 0.5]];

    for (const [vx, vy] of drawPositions) {
      const { px, py } = mapVisualPointToPdf(box, vx, vy);
      const effAngle = rotation + box.rotation;

      if (embeddedImg) {
        const w = Math.min(box.displayW * 0.35, embeddedImg.width * (fontSize / 40));
        const h = (embeddedImg.height / embeddedImg.width) * w;
        page.drawImage(embeddedImg, {
          x: px - w / 2,
          y: py - h / 2,
          width: w,
          height: h,
          opacity,
          rotate: degrees(effAngle),
        });
      } else if (complexPng) {
        const w = complexPng.width;
        const h = complexPng.height;
        page.drawImage(complexPng.img, {
          x: px - w / 2,
          y: py - h / 2,
          width: w,
          height: h,
          opacity,
          rotate: degrees(effAngle),
        });
      } else {
        const tw = font.widthOfTextAtSize(text, fontSize);
        page.drawText(text, {
          x: px - tw / 2,
          y: py - fontSize / 3,
          size: fontSize,
          font,
          color: rgb(col.r, col.g, col.b),
          opacity,
          rotate: degrees(effAngle),
        });
      }
    }
  }

  return { bytes: new Uint8Array(await doc.save()), usedCanvasForComplexScript };
}

// 10. Page Numbers (CropBox + rotation aware)
export async function addPageNumbers(inputBytes, options = {}) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const total = doc.getPageCount();
  const {
    format = 'n_of_total', // n | page_n | n_of_total
    position = 'bottom-center', // bottom-left | bottom-center | bottom-right | top-center
    startNumber = 1,
    skipFirstPage = false,
    fontSize = 11,
    margin = 28,
    color = '#374151',
  } = options;

  const col = hexToRgbUnit(color);

  for (let p = 1; p <= total; p++) {
    if (skipFirstPage && p === 1) continue;
    const displayNum = startNumber + (p - 1) - (skipFirstPage ? 1 : 0);
    const displayTotal = startNumber + total - 1 - (skipFirstPage ? 1 : 0);
    const label =
      format === 'n'
        ? String(displayNum)
        : format === 'page_n'
        ? `Page ${displayNum}`
        : `${displayNum} of ${displayTotal}`;

    const page = doc.getPage(p - 1);
    const box = getEffectivePageBox(page);
    const tw = font.widthOfTextAtSize(label, fontSize);

    const vx = position.includes('left')
      ? margin + tw / 2
      : position.includes('right')
      ? box.displayW - margin - tw / 2
      : box.displayW / 2;
    const vy = position.startsWith('top') ? margin : box.displayH - margin;

    const { px, py } = mapVisualPointToPdf(box, vx, vy);
    page.drawText(label, {
      x: px - tw / 2,
      y: py,
      size: fontSize,
      font,
      color: rgb(col.r, col.g, col.b),
      rotate: degrees(box.rotation),
    });
  }

  return { bytes: new Uint8Array(await doc.save()), pageCount: total };
}

// 11. Sign PDF (visual signature, NOT certificate-based digital signature)
export async function applySignature(inputBytes, { signaturePngBytes, placements = [], addDate = false }) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes));
  const sigImg = await doc.embedPng(ensureUint8(signaturePngBytes));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const dateText = addDate ? new Date().toISOString().slice(0, 10) : '';

  for (const pl of placements) {
    const pageIdx = (pl.pageNum || 1) - 1;
    if (pageIdx < 0 || pageIdx >= doc.getPageCount()) continue;
    const page = doc.getPage(pageIdx);
    const box = getEffectivePageBox(page);
    const w = pl.wNorm * box.displayW;
    const h = pl.hNorm * box.displayH;
    const vx = pl.xNorm * box.displayW + w / 2;
    const vy = pl.yNorm * box.displayH + h / 2;
    const { px, py } = mapVisualPointToPdf(box, vx, vy);

    page.drawImage(sigImg, {
      x: px - w / 2,
      y: py - h / 2,
      width: w,
      height: h,
      rotate: degrees(box.rotation),
    });
    if (dateText) {
      page.drawText(dateText, {
        x: px - w / 2,
        y: py - h / 2 - 12,
        size: 9,
        font,
        color: rgb(0.2, 0.25, 0.3),
        rotate: degrees(box.rotation),
      });
    }
  }

  return { bytes: new Uint8Array(await doc.save()) };
}

// 12. PDF Metadata Inspect & Remove (Info dict + XMP stream)
export async function readPdfMetadata(inputBytes) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes), { updateMetadata: false });
  const hasXmp = doc.catalog.has(doc.context.obj('Metadata'));
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    creationDate: doc.getCreationDate()?.toISOString() || '',
    modificationDate: doc.getModificationDate()?.toISOString() || '',
    hasXmp,
    pageCount: doc.getPageCount(),
  };
}

export async function removePdfMetadata(inputBytes) {
  const doc = await PDFDocument.load(ensureUint8(inputBytes), { updateMetadata: false });
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');
  // Delete Info dictionary entries directly so re-reading shows truly empty
  const infoRef = doc.context.trailerInfo.Info;
  if (infoRef) {
    doc.context.delete(infoRef);
    delete doc.context.trailerInfo.Info;
  }
  // Remove XMP Metadata stream from catalog
  doc.catalog.delete(doc.context.obj('Metadata'));

  const outBytes = new Uint8Array(await doc.save({ updateFieldAppearances: false, addDefaultPage: false }));
  // Re-read output to prove removal
  const verified = await readPdfMetadata(outBytes);
  return { bytes: outBytes, verified };
}
