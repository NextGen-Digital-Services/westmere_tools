import * as Comlink from 'comlink';
import { getImageWorker } from '../../workers/workerClient';
import { fileToImageData, imageDataToCanvas, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime } from '../../utils/format';

export async function runEnhancePreview(imageData, options) {
  const worker = getImageWorker();
  const clone = new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height);
  return worker.enhanceImageData(Comlink.transfer(clone, [clone.data.buffer]), options);
}

export async function runEnhance(files, options, onProgress, signal) {
  const file = files[0];
  const fmt = options.format === 'png' ? 'png' : options.format === 'webp' ? 'webp' : 'jpg';
  const quality = (Number(options.quality) || 92) / 100;
  let canvas = null;
  let upscaledCanvas = null;

  try {
    onProgress?.({ percent: 15, message: `Reading ${file.name}…` });
    const imageData = await fileToImageData(file);
    checkAbort(signal);

    onProgress?.({ percent: 40, message: 'Applying levels, denoise, colour, and sharpening…' });
    const worker = getImageWorker();
    const enhanced = await worker.enhanceImageData(
      Comlink.transfer(imageData, [imageData.data.buffer]),
      options
    );
    checkAbort(signal);

    canvas = imageDataToCanvas(enhanced);
    let note = 'Enhanced at full resolution.';

    if (options.aiUpscale) {
      onProgress?.({ percent: 60, message: 'Loading ESRGAN 2× model for upscale pass…' });
      const { upscaleCanvasWithAi } = await import('./upscaler');
      const res = await upscaleCanvasWithAi(canvas, 2, 128, onProgress, signal);
      upscaledCanvas = res.canvas;
      canvas = upscaledCanvas;
      note = `Enhanced + AI 2× upscaled (${res.backend.toUpperCase()}).`;
    }

    onProgress?.({ percent: 94, message: 'Encoding output…' });
    const mime = extToMime(fmt);
    const blob = await canvasToBlob(canvas, mime, quality);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, 'enhanced', fmt),
        blob,
        size: blob.size,
        width: canvas.width,
        height: canvas.height,
        mime,
        note,
      },
    ];
  } finally {
    releaseCanvas(canvas);
    releaseCanvas(upscaledCanvas);
  }
}
