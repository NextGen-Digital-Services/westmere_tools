/**
 * Pure security & cryptography utilities (Developer Studio):
 * UUID v4/v7, bias-free crypto Password Generator, MD5/SHA-1/SHA-256/SHA-512 hashing.
 */
import SparkMD5 from 'spark-md5';

function getCryptoObj() {
  if (typeof globalThis.crypto !== 'undefined') return globalThis.crypto;
  throw new Error('Web Crypto API is unavailable in this environment.');
}

function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function generateUuidV4() {
  const c = getCryptoObj();
  if (typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * RFC 9562 UUIDv7 (48-bit Unix ms timestamp + version 7 + random payload).
 */
export function generateUuidV7(nowMs = Date.now()) {
  const c = getCryptoObj();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);

  const ts = BigInt(nowMs);
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);

  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122

  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUuids(options = {}) {
  const version = options.version === 'v7' ? 'v7' : 'v4';
  const count = Math.max(1, Math.min(1000, Math.round(Number(options.count) || 1)));
  const fn = version === 'v7' ? generateUuidV7 : generateUuidV4;
  const list = Array.from({ length: count }, () => fn());
  return { ok: true, list, output: list.join('\n'), version, count };
}

/**
 * Modulo-bias-free uniform random integer in [0, max).
 */
export function secureRandomInt(max) {
  if (!Number.isInteger(max) || max <= 0 || max > 0xffffffff) {
    throw new Error('Range max must be a positive 32-bit integer.');
  }
  const c = getCryptoObj();
  const limit = Math.floor(0x100000000 / max) * max;
  const arr = new Uint32Array(1);
  while (true) {
    c.getRandomValues(arr);
    if (arr[0] < limit) {
      return arr[0] % max;
    }
  }
}

export function generatePassword(options = {}) {
  const length = Math.max(4, Math.min(256, Math.round(Number(options.length) || 16)));
  const sets = [];
  if (options.upper !== false) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
  if (options.lower !== false) sets.push('abcdefghijkmnopqrstuvwxyz');
  if (options.digits !== false) sets.push('23456789');
  if (options.symbols !== false) sets.push('!@#$%^&*()-_=+[]{}|;:,.<>?');

  // Use full ASCII pools when excludeAmbiguous is false
  const poolSets = options.excludeAmbiguous
    ? sets
    : [
        options.upper !== false ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '',
        options.lower !== false ? 'abcdefghijklmnopqrstuvwxyz' : '',
        options.digits !== false ? '0123456789' : '',
        options.symbols !== false ? '!@#$%^&*()-_=+[]{}|;:,.<>?' : '',
      ].filter(Boolean);

  if (poolSets.length === 0) {
    return { ok: false, error: 'Enable at least one character set.' };
  }

  const combined = poolSets.join('');
  const chars = [];

  // Guarantee at least one char from each selected set (when length allows)
  for (let i = 0; i < poolSets.length && chars.length < length; i++) {
    const s = poolSets[i];
    chars.push(s[secureRandomInt(s.length)]);
  }
  while (chars.length < length) {
    chars.push(combined[secureRandomInt(combined.length)]);
  }

  // Fisher-Yates shuffle using bias-free crypto RNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  const password = chars.join('');
  const entropyBits = Math.round(length * Math.log2(combined.length));
  const strength =
    entropyBits >= 100
      ? 'Very Strong'
      : entropyBits >= 72
      ? 'Strong'
      : entropyBits >= 50
      ? 'Moderate'
      : 'Weak';

  return { ok: true, output: password, entropyBits, strength, poolSize: combined.length };
}

export async function hashBytes(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const md5 = SparkMD5.ArrayBuffer.hash(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

  const subtle = getCryptoObj().subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto API unavailable (requires HTTPS or localhost).');
  }

  const [sha1Buf, sha256Buf, sha512Buf] = await Promise.all([
    subtle.digest('SHA-1', buf),
    subtle.digest('SHA-256', buf),
    subtle.digest('SHA-512', buf),
  ]);

  return {
    md5,
    sha1: bytesToHex(new Uint8Array(sha1Buf)),
    sha256: bytesToHex(new Uint8Array(sha256Buf)),
    sha512: bytesToHex(new Uint8Array(sha512Buf)),
    bytes: buf.byteLength,
  };
}

export async function hashText(text) {
  const bytes = new TextEncoder().encode(typeof text === 'string' ? text : '');
  const digests = await hashBytes(bytes);
  const output = [
    `MD5 (unsafe for security):    ${digests.md5}`,
    `SHA-1 (unsafe for security):  ${digests.sha1}`,
    `SHA-256:                      ${digests.sha256}`,
    `SHA-512:                      ${digests.sha512}`,
  ].join('\n');
  return { ok: true, ...digests, output };
}
