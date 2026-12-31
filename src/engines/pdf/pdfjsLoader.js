/**
 * Lazy-loaded pdf.js loader pointing exclusively to locally bundled assets:
 * /pdfjs/pdf.worker.min.mjs, /pdfjs/cmaps/, /pdfjs/standard_fonts/
 */

let pdfjsLibCache = null;

export async function getPdfJs() {
  if (pdfjsLibCache) return pdfjsLibCache;
  const pdfjs = await import('pdfjs-dist');
  if (typeof window !== 'undefined') {
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  }
  pdfjsLibCache = pdfjs;
  return pdfjs;
}

export async function openPdfJs(bytes, password = undefined) {
  const pdfjs = await getPdfJs();
  const data = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes).slice();
  const task = pdfjs.getDocument({
    data,
    password,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    useSystemFonts: true,
  });
  return task.promise;
}

export async function renderPageToCanvas(pdfDoc, pageNum, { dpi = 150, scale = null, maxCanvasDim = 3200 } = {}) {
  const page = await pdfDoc.getPage(pageNum);
  const baseVp = page.getViewport({ scale: 1 });
  let targetScale = scale ?? dpi / 72;

  // Cap canvas dimensions on mobile / low-memory devices
  const isMobile = typeof navigator !== 'undefined' && /iPad|iPhone|iPod|Android/.test(navigator.userAgent);
  const cap = isMobile ? Math.min(2048, maxCanvasDim) : maxCanvasDim;
  const maxSide = Math.max(baseVp.width, baseVp.height) * targetScale;
  if (maxSide > cap) {
    targetScale = cap / Math.max(baseVp.width, baseVp.height);
  }

  const viewport = page.getViewport({ scale: targetScale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, width: canvas.width, height: canvas.height, viewport };
}

/**
 * Extract structured lines (detecting approximate heading sizes and paragraph gaps)
 * from a PDF page via pdf.js text positions.
 */
export async function extractPageTextLines(pdfDoc, pageNum) {
  const page = await pdfDoc.getPage(pageNum);
  const content = await page.getTextContent();
  const items = content.items || [];
  if (!items.length) return { lines: [], hasText: false };

  const sorted = items
    .filter((it) => typeof it.str === 'string' && it.str.length > 0)
    .map((it) => ({
      str: it.str,
      x: it.transform[4],
      y: it.transform[5],
      fontSize: Math.abs(it.height || Math.hypot(it.transform[0], it.transform[1]) || 12),
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const lines = [];
  for (const item of sorted) {
    const prev = lines[lines.length - 1];
    if (prev && Math.abs(prev.y - item.y) <= Math.max(3, item.fontSize * 0.45)) {
      const gap = item.x - prev.lastX;
      prev.text += gap > 4 && !prev.text.endsWith(' ') ? ` ${item.str}` : item.str;
      prev.lastX = item.x + item.str.length * (item.fontSize * 0.45);
      prev.maxFont = Math.max(prev.maxFont, item.fontSize);
    } else {
      lines.push({
        y: item.y,
        lastX: item.x + item.str.length * (item.fontSize * 0.45),
        maxFont: item.fontSize,
        text: item.str,
      });
    }
  }

  return {
    lines: lines.map((l) => ({ text: l.text.trim(), fontSize: l.maxFont, y: l.y })).filter((l) => l.text.length > 0),
    hasText: lines.some((l) => l.text.trim().length > 0),
  };
}
