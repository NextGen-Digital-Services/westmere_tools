import * as Comlink from 'comlink';
import { getImageWorker } from '../../workers/workerClient';
import { fileToImageData, imageDataToCanvas, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime } from '../../utils/format';

export async function runRestore(files, options = {}, onProgress, signal) {
  const file = files[0];
  const fmt = options.format === 'jpg' ? 'jpg' : 'png';
  let canvas = null;
  let upscaledCanvas = null;

  try {
    onProgress?.({ percent: 10, message: `Reading ${file.name}…` });
    let imageData = await fileToImageData(file);
    checkAbort(signal);

    const worker = getImageWorker();

    // 1. Optional scratch/dust inpainting
    if (options.maskData && options.maskData.length === imageData.width * imageData.height) {
      let hasMask = false;
      for (let i = 0; i < options.maskData.length; i++) {
        if (options.maskData[i] > 127) {
          hasMask = true;
          break;
        }
      }
      if (hasMask) {
        onProgress?.({ percent: 30, message: 'Inpainting brushed scratches and dust…' });
        const maskCopy = new Uint8Array(options.maskData);
        imageData = await worker.inpaintDiffusion(
          Comlink.transfer(imageData, [imageData.data.buffer]),
          Comlink.transfer(maskCopy, [maskCopy.buffer])
        );
        checkAbort(signal);
      }
    }

    // 2. Denoise, fade correction, colour cast correction, mild sharpen
    onProgress?.({ percent: 55, message: 'Applying fade, colour cast, and denoise filters…' });
    const enhanced = await worker.enhanceImageData(
      Comlink.transfer(imageData, [imageData.data.buffer]),
      {
        autoLevels: false,
        fadeCorrection: Boolean(options.fadeCorrection),
        castCorrection: Boolean(options.castCorrection),
        denoise: Number(options.denoise) || 0,
        sharpen: Number(options.sharpen) || 0,
        brightness: 0,
        contrast: options.fadeCorrection ? 5 : 0,
        saturation: options.fadeCorrection ? 4 : 0,
      }
    );
    checkAbort(signal);

    canvas = imageDataToCanvas(enhanced);
    let note = 'Applied scratch inpainting and tonal restoration (no face reconstruction or colourisation).';

    if (options.aiUpscale) {
      onProgress?.({ percent: 70, message: 'Running optional AI 2× upscale pass…' });
      const { upscaleCanvasWithAi } = await import('./upscaler');
      const res = await upscaleCanvasWithAi(canvas, 2, 128, onProgress, signal);
      upscaledCanvas = res.canvas;
      canvas = upscaledCanvas;
      note = `Restored + AI 2× upscaled (${res.backend.toUpperCase()}). No face reconstruction or colourisation.`;
    }

    const mime = extToMime(fmt);
    const blob = await canvasToBlob(canvas, mime, 0.94);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, 'restored', fmt),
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
