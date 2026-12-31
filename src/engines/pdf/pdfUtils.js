import { zipSync } from 'fflate';

export const PDF_MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB hard guard for browser safety

/**
 * Validate PDF by magic file signature (%PDF- within first 1024 bytes), not just extension.
 */
export function hasPdfSignature(bytes) {
  if (!bytes || bytes.length < 5) return false;
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const scanLen = Math.min(view.length - 4, 1024);
  for (let i = 0; i <= scanLen; i++) {
    if (
      view[i] === 0x25 && // %
      view[i + 1] === 0x50 && // P
      view[i + 2] === 0x44 && // D
      view[i + 3] === 0x46 && // F
      view[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Parse page range strings like "1-3,5,8-" into ordered unique 1-based page numbers.
 * Rejects invalid tokens, reversed ranges, zeros, or out-of-bounds values.
 */
export function parsePageRanges(rangeStr, pageCount) {
  const maxPages = Number(pageCount);
  if (!Number.isInteger(maxPages) || maxPages < 1) {
    return { ok: false, error: 'Document has no pages.' };
  }
  const raw = String(rangeStr ?? '').trim();
  if (!raw) {
    return { ok: false, error: 'Enter a page range such as 1-3,5,8-.' };
  }

  const tokens = raw.split(',').map((t) => t.trim()).filter(Boolean);
  if (!tokens.length) {
    return { ok: false, error: 'Enter a valid page range such as 1-3,5,8-.' };
  }

  const result = [];
  const seen = new Set();

  for (const token of tokens) {
    // Open-ended: "8-"
    const openEnd = token.match(/^(\d+)-$/);
    if (openEnd) {
      const start = Number(openEnd[1]);
      if (start < 1 || start > maxPages) {
        return { ok: false, error: `Page ${start} is out of range (1–${maxPages}).` };
      }
      for (let p = start; p <= maxPages; p++) {
        if (!seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
      continue;
    }

    // Closed range: "1-3"
    const closed = token.match(/^(\d+)-(\d+)$/);
    if (closed) {
      const start = Number(closed[1]);
      const end = Number(closed[2]);
      if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
        return { ok: false, error: `Range "${token}" is out of bounds (1–${maxPages}).` };
      }
      if (end < start) {
        return { ok: false, error: `Invalid range "${token}": end page is before start page.` };
      }
      for (let p = start; p <= end; p++) {
        if (!seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
      continue;
    }

    // Single page: "5"
    if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p < 1 || p > maxPages) {
        return { ok: false, error: `Page ${p} is out of range (1–${maxPages}).` };
      }
      if (!seen.has(p)) {
        seen.add(p);
        result.push(p);
      }
      continue;
    }

    return { ok: false, error: `Invalid range token "${token}". Use formats like 1-3,5,8-.` };
  }

  return { ok: true, pages: result };
}

/**
 * Compute split groups of 1-based page numbers.
 * Example: 10 pages every 3 => [[1,2,3],[4,5,6],[7,8,9],[10]]
 */
export function computeSplitGroups(pageCount, mode = 'every-n', value = 1) {
  if (mode === 'every-page') {
    return { ok: true, groups: Array.from({ length: pageCount }, (_, i) => [i + 1]) };
  }
  if (mode === 'ranges') {
    const tokens = String(value || '').split(',').map((t) => t.trim()).filter(Boolean);
    if (!tokens.length) return { ok: false, error: 'Enter at least one range (e.g. 1-3, 4-10).' };
    const groups = [];
    for (const token of tokens) {
      const parsed = parsePageRanges(token, pageCount);
      if (!parsed.ok) return parsed;
      groups.push(parsed.pages);
    }
    return { ok: true, groups };
  }
  const n = Math.max(1, Math.round(Number(value) || 1));
  const groups = [];
  for (let start = 1; start <= pageCount; start += n) {
    const g = [];
    for (let p = start; p < Math.min(pageCount + 1, start + n); p++) {
      g.push(p);
    }
    groups.push(g);
  }
  return { ok: true, groups };
}

export function formatRangeLabel(pages) {
  if (!pages?.length) return 'p0';
  if (pages.length === 1) return `p${pages[0]}`;
  const isContiguous = pages.every((p, i) => i === 0 || p === pages[i - 1] + 1);
  if (isContiguous) return `p${pages[0]}-${pages[pages.length - 1]}`;
  return `p${pages.slice(0, 3).join('_')}${pages.length > 3 ? '_etc' : ''}`;
}

/**
 * Effective page CropBox + rotation geometry so overlays match visual previews exactly
 * across rotated pages (0/90/180/270), CropBox offsets, and mixed page sizes.
 */
export function getEffectivePageBox(page) {
  const crop = typeof page.getCropBox === 'function' ? page.getCropBox() : page.getMediaBox();
  const rawAngle = page.getRotation?.().angle || 0;
  const rotation = ((rawAngle % 360) + 360) % 360;
  const swapped = rotation === 90 || rotation === 270;
  return {
    x: crop.x || 0,
    y: crop.y || 0,
    width: crop.width,
    height: crop.height,
    rotation,
    displayW: swapped ? crop.height : crop.width,
    displayH: swapped ? crop.width : crop.height,
  };
}

/**
 * Map a point in visual top-left space (vx, vy) on [0..displayW, 0..displayH]
 * into pdf-lib page coordinates (px, py) accounting for CropBox offset and rotation.
 */
export function mapVisualPointToPdf(box, vx, vy) {
  const { x, y, width, height, rotation } = box;
  if (rotation === 90) {
    return { px: x + vy, py: y + vx };
  }
  if (rotation === 180) {
    return { px: x + (width - vx), py: y + vy };
  }
  if (rotation === 270) {
    return { px: x + (width - vy), py: y + (height - vx) };
  }
  // 0 deg: visual top-left -> PDF bottom-left
  return { px: x + vx, py: y + (height - vy) };
}

/**
 * Detect Devanagari (Hindi) or Arabic/Urdu scripts that WinAnsi PDF fonts cannot shape.
 */
export function hasComplexScript(text) {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u097F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(
    String(text || '')
  );
}

/**
 * Render arbitrary Unicode / Hindi / Urdu RTL text onto a high-res transparent PNG canvas
 * so shaping and RTL ordering match browser HarfBuzz rendering exactly.
 */
export async function renderTextToPngBytes(text, { fontSize = 36, color = '#0B1F3A', fontWeight = 700, scale = 3 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const pxSize = Math.max(12, fontSize) * scale;
  const font = `${fontWeight} ${pxSize}px Inter, "Noto Sans Devanagari", "Noto Nastaliq Urdu", system-ui, sans-serif`;
  ctx.font = font;
  const isRtl = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
  const metrics = ctx.measureText(text);
  const pad = Math.round(pxSize * 0.45);
  canvas.width = Math.max(16, Math.ceil(metrics.width + pad * 2));
  canvas.height = Math.max(16, Math.ceil(pxSize * 1.65 + pad));

  ctx.font = font;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const logicalW = canvas.width / scale;
  const logicalH = canvas.height / scale;
  canvas.width = 0;
  canvas.height = 0;
  return { bytes, width: logicalW, height: logicalH };
}

/**
 * Create a ZIP archive using fflate from [{ name, bytes }] entries.
 */
export function buildZipBlob(entries) {
  const map = {};
  const used = new Set();
  for (const entry of entries) {
    let name = entry.name;
    let i = 1;
    while (used.has(name)) {
      const dot = entry.name.lastIndexOf('.');
      const base = dot > 0 ? entry.name.slice(0, dot) : entry.name;
      const ext = dot > 0 ? entry.name.slice(dot) : '';
      name = `${base}_${i++}${ext}`;
    }
    used.add(name);
    map[name] = entry.bytes instanceof Uint8Array ? entry.bytes : new Uint8Array(entry.bytes);
  }
  const zipped = zipSync(map, { level: 6 });
  return new Blob([zipped], { type: 'application/zip' });
}

export function hexToRgbUnit(hex = '#0B1F3A') {
  const clean = String(hex || '#0B1F3A').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return {
    r: (parseInt(full.slice(0, 2), 16) || 0) / 255,
    g: (parseInt(full.slice(2, 4), 16) || 0) / 255,
    b: (parseInt(full.slice(4, 6), 16) || 0) / 255,
  };
}
