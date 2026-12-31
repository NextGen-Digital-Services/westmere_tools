import { decodeImage, canvasToBlob, releaseCanvas, checkCanvasSize } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime, getExtension } from '../../utils/format';

function resolveFormat(file, requested) {
  if (requested && requested !== 'auto') return requested === 'jpeg' ? 'jpg' : requested;
  const ext = getExtension(file.name);
  if (['jpg', 'jpeg'].includes(ext)) return 'jpg';
  if (['png', 'webp', 'avif'].includes(ext)) return ext;
  return 'png';
}

export async function runRotate(files, options, onProgress, signal) {
  const file = files[0];
  const angle = Number(options.angle) || 0;
  const flipH = Boolean(options.flipH);
  const flipV = Boolean(options.flipV);
  const fmt = resolveFormat(file, options.format);
  const quality = (Number(options.quality) || 92) / 100;
  const useFill = fmt === 'jpg' || !options.transparent;
  const bgColor = options.bgColor || '#FFFFFF';

  let decoded = null;
  let canvas = null;

  try {
    onProgress?.({ percent: 25, message: 'Decoding image…' });
    decoded = await decodeImage(file);
    checkAbort(signal);

    const rad = (angle * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));

    const outW = Math.max(1, Math.round(decoded.width * cos + decoded.height * sin));
    const outH = Math.max(1, Math.round(decoded.width * sin + decoded.height * cos));

    const limit = checkCanvasSize(outW, outH);
    if (!limit.ok) throw new Error(limit.reason);

    onProgress?.({ percent: 65, message: `Rotating ${angle}°…` });
    canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (useFill) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.translate(outW / 2, outH / 2);
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(decoded.source, -decoded.width / 2, -decoded.height / 2);

    checkAbort(signal);
    const mime = extToMime(fmt);
    const blob = await canvasToBlob(canvas, mime, quality);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, 'rotated', fmt),
        blob,
        size: blob.size,
        width: outW,
        height: outH,
        mime,
      },
    ];
  } finally {
    decoded?.close();
    releaseCanvas(canvas);
  }
}
