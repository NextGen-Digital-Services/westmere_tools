/**
 * Pure utility tools (Developer Studio):
 * Unix Timestamp converter, Color Converter & WCAG contrast checker,
 * QR Code generator payload builder & renderer, Regex tester helper.
 */

export function convertTimestamp(input, options = {}) {
  const raw = String(input ?? '').trim();
  if (!raw) {
    return { ok: false, error: 'Enter a Unix timestamp or an ISO/date string.' };
  }

  // Numeric timestamp (seconds or milliseconds)
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      return { ok: false, error: 'Timestamp is not a finite number.' };
    }
    const unit = options.unit || 'auto';
    const isMs = unit === 'ms' || (unit === 'auto' && Math.abs(num) >= 1e11);
    const ms = isMs ? Math.round(num) : Math.round(num * 1000);
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: 'Timestamp is outside the valid Date range.' };
    }
    const isoUtc = date.toISOString().replace('.000Z', 'Z');
    return {
      ok: true,
      direction: 'to-date',
      seconds: Math.floor(ms / 1000),
      milliseconds: ms,
      utc: isoUtc,
      local: date.toLocaleString(),
      output: isoUtc,
    };
  }

  // Date string -> Unix timestamp
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return {
      ok: false,
      error: 'Unrecognized date or timestamp. Try 0, 1700000000, or 2026-01-15T12:00:00Z.',
    };
  }
  const ms = parsed.getTime();
  const isoUtc = parsed.toISOString().replace('.000Z', 'Z');
  return {
    ok: true,
    direction: 'to-epoch',
    seconds: Math.floor(ms / 1000),
    milliseconds: ms,
    utc: isoUtc,
    local: parsed.toLocaleString(),
    output: String(Math.floor(ms / 1000)),
  };
}

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r, g, b) {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) / 6;
        break;
      case gn:
        h = ((bn - rn) / delta + 2) / 6;
        break;
      default:
        h = ((rn - gn) / delta + 4) / 6;
        break;
    }
  }

  return {
    h: Math.round(h * 360) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = clampByte(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: clampByte(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: clampByte(hue2rgb(p, q, hn) * 255),
    b: clampByte(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function parseColor(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  const hexMatch = raw.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  const rgbMatch = raw.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if ([r, g, b].every((n) => Number.isFinite(n) && n >= 0 && n <= 255)) {
      return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
    }
  }

  const hslMatch = raw.match(/^hsla?\(\s*(-?[\d.]+)\s*,\s*([\d.]+)%?\s*,\s*([\d.]+)%?/i);
  if (hslMatch) {
    return hslToRgb(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
  }

  return null;
}

export function relativeLuminance({ r, g, b }) {
  const linear = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(colorA, colorB) {
  const a = typeof colorA === 'string' ? parseColor(colorA) : colorA;
  const b = typeof colorB === 'string' ? parseColor(colorB) : colorB;
  if (!a || !b) return null;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return {
    ratio: Number(ratio.toFixed(2)),
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
  };
}

export function convertColor(input, compareBg = '#FFFFFF') {
  const rgb = parseColor(input);
  if (!rgb) {
    return { ok: false, error: 'Enter a valid HEX (#C9A24B), RGB (rgb(201, 162, 75)), or HSL colour.' };
  }
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const rgbStr = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
  const contrast = contrastRatio(rgb, compareBg);

  return {
    ok: true,
    hex,
    rgb,
    hsl,
    rgbStr,
    hslStr,
    contrast,
    output: `${hex}\n${rgbStr}\n${hslStr}`,
  };
}

export function buildQrPayload(mode, fields = {}) {
  if (mode === 'wifi') {
    const ssid = (fields.ssid || '').trim();
    if (!ssid) return { ok: false, error: 'Enter a Wi-Fi network name (SSID).' };
    const auth = fields.auth || 'WPA';
    const pass = fields.password || '';
    const hidden = fields.hidden ? 'true' : 'false';
    const esc = (s) => s.replace(/([\\;,:"])/g, '\\$1');
    return { ok: true, payload: `WIFI:T:${auth};S:${esc(ssid)};P:${esc(pass)};H:${hidden};;` };
  }
  if (mode === 'vcard') {
    const name = (fields.name || '').trim();
    if (!name) return { ok: false, error: 'Enter a contact name for the vCard.' };
    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${name}`,
      fields.org ? `ORG:${fields.org}` : '',
      fields.phone ? `TEL:${fields.phone}` : '',
      fields.email ? `EMAIL:${fields.email}` : '',
      fields.url ? `URL:${fields.url}` : '',
      'END:VCARD',
    ].filter(Boolean);
    return { ok: true, payload: lines.join('\n') };
  }
  const text = (fields.text || '').trim();
  if (!text) return { ok: false, error: 'Enter text or a URL to encode.' };
  return { ok: true, payload: text };
}

export async function generateQrCode(payload, options = {}) {
  if (!payload || !payload.trim()) {
    return { ok: false, error: 'QR payload is empty.' };
  }
  const QRCode = await import('qrcode');
  const size = Math.max(128, Math.min(1024, Number(options.size) || 320));
  const fg = options.fg || '#0B1F3A';
  const bg = options.bg || '#FFFFFF';
  const contrast = contrastRatio(fg, bg);

  const qrOpts = {
    width: size,
    margin: 2,
    errorCorrectionLevel: options.ecc || 'M',
    color: { dark: fg, light: bg },
  };

  const [pngDataUrl, svg] = await Promise.all([
    QRCode.toDataURL(payload, qrOpts),
    QRCode.toString(payload, { ...qrOpts, type: 'svg' }),
  ]);

  return {
    ok: true,
    pngDataUrl,
    svg,
    contrast,
    lowContrastWarning: contrast ? contrast.ratio < 3 : false,
  };
}

export function runRegexTest(text, pattern, flags = 'g', replacement = '') {
  if (!pattern) {
    return { ok: true, matches: [], replaced: text, count: 0 };
  }
  try {
    const cleanFlags = [...new Set(flags.replace(/[^gimsuyd]/g, '').split(''))].join('');
    const re = new RegExp(pattern, cleanFlags);
    const matches = [];

    if (cleanFlags.includes('g')) {
      let m;
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard++ < 10000) {
        matches.push({
          match: m[0],
          index: m.index,
          length: m[0].length,
          groups: m.slice(1),
          namedGroups: m.groups || null,
        });
        if (m[0].length === 0) re.lastIndex++;
      }
    } else {
      const m = re.exec(text);
      if (m) {
        matches.push({
          match: m[0],
          index: m.index,
          length: m[0].length,
          groups: m.slice(1),
          namedGroups: m.groups || null,
        });
      }
    }

    const replaced = replacement !== undefined ? text.replace(re, replacement) : text;
    return { ok: true, matches, count: matches.length, replaced };
  } catch (err) {
    return { ok: false, error: `Invalid regular expression: ${err.message}` };
  }
}
