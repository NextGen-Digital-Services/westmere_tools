export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatPercentChange(originalBytes, newBytes) {
  if (!originalBytes || !Number.isFinite(newBytes)) return { label: '—', delta: 0 };
  const pct = ((newBytes - originalBytes) / originalBytes) * 100;
  if (Math.abs(pct) < 0.1) return { label: '0%', delta: 0 };
  const sign = pct > 0 ? '+' : '';
  return { label: `${sign}${pct.toFixed(1)}%`, delta: pct };
}

export function stripExtension(filename = 'image') {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

export function getExtension(filename = '') {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

export function mimeToExt(mime = '') {
  const map = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/svg+xml': 'svg',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'application/pdf': 'pdf',
  };
  return map[mime.toLowerCase()] || 'png';
}

export function extToMime(ext = '') {
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    svg: 'image/svg+xml',
    heic: 'image/heic',
    heif: 'image/heif',
    pdf: 'application/pdf',
  };
  return map[ext.toLowerCase()] || 'application/octet-stream';
}

export function buildOutputName(originalName, suffix, targetExt) {
  const base = stripExtension(originalName);
  const safeSuffix = suffix ? `-${suffix}` : '';
  return `${base}${safeSuffix}.${targetExt}`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function checkAbort(signal) {
  if (signal?.aborted) {
    const err = new DOMException('Processing cancelled.', 'AbortError');
    throw err;
  }
}

export function isAbortError(err) {
  return err?.name === 'AbortError' || /cancelled|aborted/i.test(err?.message || '');
}
