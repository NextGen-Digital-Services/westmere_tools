import { decodeImage, canvasToBlob, releaseCanvas, checkCanvasSize } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime, getExtension } from '../../utils/format';

function resolveFormat(file, requested) {
  if (requested && requested !== 'auto') return requested === 'jpeg' ? 'jpg' : requested;
  const ext = getExtension(file.name);
  if (['jpg', 'jpeg'].includes(ext)) return 'jpg';
  if (['png', 'webp', 'avif'].includes(ext)) return ext;
  return 'png';
}

export async function runCrop(files, options, onProgress, signal) {
  const file = files[0];
  const fmt = resolveFormat(file, options.format);
  const quality = (Number(options.quality) || 92) / 100;

  let decoded = null;
  let canvas = null;

  try {
    onProgress?.({ percent: 20, message: 'Decoding original image…' });
    decoded = await decodeImage(file);
    checkAbort(signal);

    // cropRect is normalized 0..1 relative to the full EXIF-corrected image
    const rect = options.cropRect || { x: 0, y: 0, w: 1, h: 1 };
    const sx = Math.max(0, Math.round(rect.x * decoded.width));
    const sy = Math.max(0, Math.round(rect.y * decoded.height));
    const sw = Math.max(1, Math.min(decoded.width - sx, Math.round(rect.w * decoded.width)));
    const sh = Math.max(1, Math.min(decoded.height - sy, Math.round(rect.h * decoded.height)));

    const limit = checkCanvasSize(sw, sh);
    if (!limit.ok) throw new Error(limit.reason);

    onProgress?.({ percent: 60, message: `Cropping to ${sw} × ${sh}px…` });
    canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (fmt === 'jpg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sw, sh);
    }
    ctx.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, sw, sh);

    checkAbort(signal);
    const mime = extToMime(fmt);
    const blob = await canvasToBlob(canvas, mime, quality);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, 'cropped', fmt),
        blob,
        size: blob.size,
        width: sw,
        height: sh,
        mime,
      },
    ];
  } finally {
    decoded?.close();
    releaseCanvas(canvas);
  }
}
