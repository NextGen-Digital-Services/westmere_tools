/**
 * Pure encoding / decoding tools (Developer Studio):
 * Unicode-safe Base64, URL encode/decode, HTML Entities, JWT Decoder.
 */

function bytesToBinaryString(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return binary;
}

function binaryStringToBytes(binary) {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function base64Encode(input, options = {}) {
  if (typeof input !== 'string') return { ok: false, error: 'Input must be text.' };
  const bytes = new TextEncoder().encode(input);
  let encoded = btoa(bytesToBinaryString(bytes));
  if (options.urlSafe) {
    encoded = encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  return { ok: true, output: encoded, bytes: bytes.length };
}

export function base64Decode(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: true, output: '' };
  }
  try {
    let normalized = input.replace(/\s+/g, '');
    if (options.urlSafe || /[-_]/.test(normalized)) {
      normalized = normalized.replace(/-/g, '+').replace(/_/g, '/');
    }
    const mod = normalized.length % 4;
    if (mod === 1) {
      throw new Error('Invalid Base64 length.');
    }
    if (mod > 0) {
      normalized += '='.repeat(4 - mod);
    }
    const binary = atob(normalized);
    const bytes = binaryStringToBytes(binary);
    const output = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return { ok: true, output, bytes: bytes.length };
  } catch (err) {
    return { ok: false, error: `Invalid Base64 input: ${err.message}` };
  }
}

export function urlEncode(input, options = {}) {
  if (typeof input !== 'string') return { ok: false, error: 'Input must be text.' };
  try {
    const output = options.mode === 'full' ? encodeURI(input) : encodeURIComponent(input);
    return { ok: true, output };
  } catch (err) {
    return { ok: false, error: `Could not encode URL: ${err.message}` };
  }
}

export function urlDecode(input, options = {}) {
  if (typeof input !== 'string') return { ok: false, error: 'Input must be text.' };
  try {
    const normalized = options.plusAsSpace ? input.replace(/\+/g, ' ') : input;
    const output = options.mode === 'full' ? decodeURI(normalized) : decodeURIComponent(normalized);
    return { ok: true, output };
  } catch (err) {
    return {
      ok: false,
      error: `Malformed percent-encoding in input (${err.message}). Check for stray "%" characters.`,
    };
  }
}

const ENTITY_ENCODE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const NAMED_DECODE_MAP = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
  copy: '©',
  reg: '®',
  trade: '™',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  euro: '€',
  pound: '£',
  yen: '¥',
};

export function htmlEntitiesEncode(input, options = {}) {
  if (typeof input !== 'string') return { ok: false, error: 'Input must be text.' };
  if (options.encodeAllNonAscii) {
    let out = '';
    for (const ch of input) {
      if (ENTITY_ENCODE_MAP[ch]) {
        out += ENTITY_ENCODE_MAP[ch];
      } else {
        const cp = ch.codePointAt(0);
        out += cp > 127 ? `&#${cp};` : ch;
      }
    }
    return { ok: true, output: out };
  }
  const output = input.replace(/[&<>"']/g, (ch) => ENTITY_ENCODE_MAP[ch]);
  return { ok: true, output };
}

export function htmlEntitiesDecode(input) {
  if (typeof input !== 'string') return { ok: false, error: 'Input must be text.' };
  const output = input
    .replace(/&#x([0-9a-fA-F]+);/g, (m, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    })
    .replace(/&#(\d+);/g, (m, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    })
    .replace(/&([a-zA-Z]+);/g, (m, name) => NAMED_DECODE_MAP[name.toLowerCase()] ?? m);
  return { ok: true, output };
}

function formatExpiryDelta(expSeconds) {
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = expSeconds - nowSec;
  const abs = Math.abs(diff);
  const units = [
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
  ];
  let phrase = `${abs}s`;
  for (const [sec, label] of units) {
    if (abs >= sec) {
      const n = Math.floor(abs / sec);
      phrase = `${n} ${label}${n === 1 ? '' : 's'}`;
      break;
    }
  }
  return diff >= 0 ? `Expires in ${phrase}` : `Expired ${phrase} ago`;
}

export function decodeJwt(token) {
  if (typeof token !== 'string' || !token.trim()) {
    return { ok: false, error: 'Paste a JWT (three dot-separated segments) to decode.' };
  }
  const clean = token.trim().replace(/^Bearer\s+/i, '');
  const parts = clean.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      error: `Expected 3 dot-separated JWT segments, found ${parts.length}.`,
    };
  }

  const hDec = base64Decode(parts[0], { urlSafe: true });
  const pDec = base64Decode(parts[1], { urlSafe: true });
  if (!hDec.ok || !pDec.ok) {
    return { ok: false, error: 'Could not Base64URL-decode JWT header or payload.' };
  }

  let header;
  let payload;
  try {
    header = JSON.parse(hDec.output);
    payload = JSON.parse(pDec.output);
  } catch (err) {
    return { ok: false, error: `JWT segment is not valid JSON: ${err.message}` };
  }

  const timestamps = {};
  for (const key of ['iat', 'nbf', 'exp']) {
    if (typeof payload?.[key] === 'number' && Number.isFinite(payload[key])) {
      timestamps[key] = new Date(payload[key] * 1000).toISOString();
    }
  }

  const isExpired = typeof payload?.exp === 'number' ? payload.exp * 1000 < Date.now() : null;
  const expiryStatus =
    typeof payload?.exp === 'number' ? formatExpiryDelta(payload.exp) : 'No exp claim present';

  return {
    ok: true,
    header,
    payload,
    signature: parts[2],
    signatureVerified: false,
    timestamps,
    isExpired,
    expiryStatus,
    output: JSON.stringify({ header, payload, signatureVerified: false, expiryStatus }, null, 2),
  };
}
