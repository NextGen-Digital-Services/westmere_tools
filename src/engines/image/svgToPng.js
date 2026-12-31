import DOMPurify from 'dompurify';
import { checkCanvasSize, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, checkAbort } from '../../utils/format';

/**
 * Sanitize SVG string with DOMPurify and strip external references
 * (http/https/data-foreign/protocol-relative href, xlink:href, url(...), @import).
 */
export function sanitizeSvg(rawSvg) {
  const clean = DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus'],
  });

  const doc = new DOMParser().parseFromString(clean, 'image/svg+xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('This SVG file contains invalid XML and cannot be rendered.');
  }

  let blockedRefs = 0;
  const isExternalRef = (val) => {
    if (!val) return false;
    const trimmed = val.trim();
    if (trimmed.startsWith('#')) return false;
    return /^(https?:|ftp:|file:|\/\/|javascript:|data:text\/html)/i.test(trimmed);
  };

  const all = doc.querySelectorAll('*');
  all.forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name === 'href' || name === 'xlink:href' || name === 'src') {
        if (isExternalRef(attr.value)) {
          el.removeAttribute(attr.name);
          blockedRefs++;
        }
      } else if (name === 'style') {
        const sanitizedStyle = attr.value.replace(/url\(([^)]+)\)/gi, (m, inner) => {
          const cleaned = inner.replace(/['"]/g, '').trim();
          if (cleaned.startsWith('#')) return m;
          blockedRefs++;
          return 'none';
        });
        if (sanitizedStyle !== attr.value) {
          el.setAttribute(attr.name, sanitizedStyle);
        }
      }
    }
    if (el.tagName.toLowerCase() === 'style') {
      const txt = el.textContent || '';
      const stripped = txt
        .replace(/@import[^;]+;/gi, () => {
          blockedRefs++;
          return '';
        })
        .replace(/url\(([^)]+)\)/gi, (m, inner) => {
          const cleaned = inner.replace(/['"]/g, '').trim();
          if (cleaned.startsWith('#')) return m;
          blockedRefs++;
          return 'none';
        });
      el.textContent = stripped;
    }
  });

  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('File does not contain a valid root <svg> element.');
  }

  let natW = parseFloat(svgEl.getAttribute('width') || '');
  let natH = parseFloat(svgEl.getAttribute('height') || '');
  const vb = (svgEl.getAttribute('viewBox') || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);

  if ((!Number.isFinite(natW) || !Number.isFinite(natH) || natW <= 0 || natH <= 0) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    natW = vb[2];
    natH = vb[3];
  }
  if (!Number.isFinite(natW) || natW <= 0) natW = 512;
  if (!Number.isFinite(natH) || natH <= 0) natH = 512;

  return {
    svgEl,
    natW,
    natH,
    blockedRefs,
    serializer: new XMLSerializer(),
  };
}

export async function runSvgToPng(files, options = {}, onProgress, signal) {
  const file = files[0];
  onProgress?.({ percent: 15, message: 'Sanitizing SVG and blocking external references…' });

  const rawText = await file.text();
  checkAbort(signal);

  const { svgEl, natW, natH, blockedRefs, serializer } = sanitizeSvg(rawText);

  let outW;
  let outH;
  if (options.mode === 'width') {
    outW = Math.max(16, Math.round(Number(options.width) || 1024));
    outH = Math.max(16, Math.round((outW / natW) * natH));
  } else {
    const scale = Math.max(0.5, Math.min(8, Number(options.scale) || 2));
    outW = Math.max(1, Math.round(natW * scale));
    outH = Math.max(1, Math.round(natH * scale));
  }

  const limit = checkCanvasSize(outW, outH);
  if (!limit.ok) throw new Error(limit.reason);

  svgEl.setAttribute('width', String(outW));
  svgEl.setAttribute('height', String(outH));
  if (!svgEl.getAttribute('viewBox')) {
    svgEl.setAttribute('viewBox', `0 0 ${natW} ${natH}`);
  }

  const safeSvg = serializer.serializeToString(svgEl);
  const svgBlob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  let canvas = null;
  try {
    onProgress?.({ percent: 55, message: `Rasterizing at ${outW} × ${outH}px…` });
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Browser could not rasterize this sanitized SVG.'));
      img.src = url;
    });
    checkAbort(signal);

    canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!options.transparent) {
      ctx.fillStyle = options.bgColor || '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.drawImage(img, 0, 0, outW, outH);
    img.src = '';

    const blob = await canvasToBlob(canvas, 'image/png', 1);
    const note =
      blockedRefs > 0
        ? `Sanitized SVG: blocked ${blockedRefs} external reference${blockedRefs === 1 ? '' : 's'}.`
        : 'Sanitized SVG rendered with no external references found.';

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, `${outW}x${outH}`, 'png'),
        blob,
        size: blob.size,
        width: outW,
        height: outH,
        mime: 'image/png',
        note,
      },
    ];
  } finally {
    URL.revokeObjectURL(url);
    releaseCanvas(canvas);
  }
}
