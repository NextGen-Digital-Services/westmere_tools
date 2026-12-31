import { fileToCanvas, checkCanvasSize, canvasToBlob, releaseCanvas, supportsWebGL } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime } from '../../utils/format';

let upscalerCache = {};

async function loadUpscaler(scale, onProgress) {
  if (upscalerCache[scale]) return upscalerCache[scale];

  onProgress?.({
    phase: 'model',
    percent: 10,
    message: `Loading ESRGAN Slim ${scale}× model…`,
  });

  const [tf, { default: Upscaler }, modelMod] = await Promise.all([
    import('@tensorflow/tfjs'),
    import('upscaler'),
    scale === 4
      ? import('@upscalerjs/esrgan-slim/4x')
      : import('@upscalerjs/esrgan-slim/2x'),
  ]);

  try {
    if (supportsWebGL()) {
      await tf.setBackend('webgl');
    } else {
      await tf.setBackend('cpu');
    }
  } catch {
    await tf.setBackend('cpu');
  }
  await tf.ready();

  onProgress?.({
    phase: 'model',
    percent: 65,
    message: `Initializing ${tf.getBackend().toUpperCase()} backend…`,
  });

  const instance = new Upscaler({
    model: modelMod.default || modelMod,
  });

  upscalerCache[scale] = { instance, backend: tf.getBackend() };
  return upscalerCache[scale];
}

export async function upscaleCanvasWithAi(srcCanvas, scale = 2, tileSize = 128, onProgress, signal) {
  const outW = srcCanvas.width * scale;
  const outH = srcCanvas.height * scale;
  const limit = checkCanvasSize(outW, outH);
  if (!limit.ok) {
    throw new Error(limit.reason);
  }

  const { instance, backend } = await loadUpscaler(scale, onProgress);
  checkAbort(signal);

  const patchSize = Math.max(64, Math.min(256, Number(tileSize) || 128));
  const padding = 4;

  const dataUrl = await instance.upscale(srcCanvas, {
    output: 'base64',
    patchSize,
    padding,
    progress: (progress) => {
      if (signal?.aborted) return;
      const pct = Math.min(99, Math.round(progress * 100));
      onProgress?.({
        phase: 'process',
        percent: pct,
        message: `Upscaling tiles (${pct}%) on ${backend.toUpperCase()}…`,
      });
    },
  });

  checkAbort(signal);

  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('Failed to decode upscaled output.'));
    img.src = dataUrl;
  });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = img.naturalWidth || outW;
  outCanvas.height = img.naturalHeight || outH;
  outCanvas.getContext('2d').drawImage(img, 0, 0);
  img.src = '';
  return { canvas: outCanvas, backend };
}

export async function runUpscale(files, options, onProgress, signal) {
  const file = files[0];
  const scale = Number(options.scale) === 4 ? 4 : 2;
  const fmt = options.format === 'jpg' ? 'jpg' : options.format === 'webp' ? 'webp' : 'png';

  let srcCanvas = null;
  let outCanvas = null;

  try {
    onProgress?.({ percent: 5, message: `Reading ${file.name}…` });
    srcCanvas = await fileToCanvas(file);
    checkAbort(signal);

    const outW = srcCanvas.width * scale;
    const outH = srcCanvas.height * scale;
    const limit = checkCanvasSize(outW, outH);
    if (!limit.ok) {
      throw new Error(limit.reason);
    }

    const res = await upscaleCanvasWithAi(srcCanvas, scale, options.tileSize, onProgress, signal);
    outCanvas = res.canvas;

    onProgress?.({ percent: 98, message: 'Encoding final image…' });
    const mime = extToMime(fmt);
    const blob = await canvasToBlob(outCanvas, mime, 0.94);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, `${scale}x`, fmt),
        blob,
        size: blob.size,
        width: outCanvas.width,
        height: outCanvas.height,
        mime,
        note: `Processed with ESRGAN Slim ${scale}× (${res.backend.toUpperCase()} backend).`,
      },
    ];
  } finally {
    releaseCanvas(srcCanvas);
    releaseCanvas(outCanvas);
  }
}
