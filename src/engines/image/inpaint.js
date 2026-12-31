/**
 * Object / Mark Removal Engine:
 * - Primary: LaMa ONNX model via onnxruntime-web (cached in IndexedDB with streaming download progress)
 *   Processes the masked region cropped around the brush stroke (512×512) and blends it seamlessly back
 *   at the image's original resolution.
 * - Fallback: Fast local harmonic diffusion inpainting running in our Web Worker when the user selects it
 *   or when the LaMa model cannot be downloaded (e.g. offline/blocked CDN).
 */
import * as Comlink from 'comlink';
import { getImageWorker } from '../../workers/workerClient';
import { fileToCanvas, canvasToBlob, releaseCanvas } from '../../utils/image';
import { fetchModelWithCache } from '../../utils/modelCache';
import { buildOutputName, checkAbort, extToMime, formatBytes } from '../../utils/format';

// Verified public LaMa ONNX fp32 mirrors
const LAMA_MODEL_URLS = [
  'https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx',
];
const LAMA_CACHE_KEY = 'lama-fp32-onnx-v1';
const MODEL_SIZE = 512;

let ortSession = null;

async function getLamaSession(onProgress, signal) {
  if (ortSession) return ortSession;

  onProgress?.({
    phase: 'model',
    percent: 1,
    message: 'Checking local cache for LaMa ONNX model…',
  });

  const modelBuffer = await fetchModelWithCache(
    LAMA_CACHE_KEY,
    LAMA_MODEL_URLS,
    (p) => {
      const sizeText = p.total ? `${formatBytes(p.loaded)} / ${formatBytes(p.total)}` : formatBytes(p.loaded);
      onProgress?.({
        phase: 'model',
        percent: p.percent,
        loaded: p.loaded,
        total: p.total,
        message: p.cached
          ? `Loaded cached LaMa model (${formatBytes(p.loaded)})`
          : `Downloading LaMa ONNX model (${p.percent}% · ${sizeText})…`,
      });
    },
    signal
  );

  checkAbort(signal);
  onProgress?.({
    phase: 'model',
    percent: 98,
    message: 'Initializing ONNX Runtime session…',
  });

  const ort = await import('onnxruntime-web');
  ort.env.wasm.numThreads = typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;

  const session = await ort.InferenceSession.create(new Uint8Array(modelBuffer), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });

  ortSession = { ort, session };
  return ortSession;
}

/**
 * Compute padded square bounding box around mask (>127) inside (width, height).
 */
function getMaskBounds(maskData, width, height) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (maskData[row + x] > 127) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX) return null;

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const pad = Math.max(64, Math.round(Math.max(boxW, boxH) * 0.65));
  const side = Math.min(Math.max(width, height), Math.max(boxW, boxH) + pad * 2);

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  let x0 = Math.round(cx - side / 2);
  let y0 = Math.round(cy - side / 2);
  let cropW = Math.min(width, Math.round(side));
  let cropH = Math.min(height, Math.round(side));

  if (x0 < 0) x0 = 0;
  if (y0 < 0) y0 = 0;
  if (x0 + cropW > width) x0 = Math.max(0, width - cropW);
  if (y0 + cropH > height) y0 = Math.max(0, height - cropH);

  return { x0, y0, cropW, cropH };
}

/**
 * Feathered blend of restored 512x512 crop back onto original full-res canvas ONLY inside the mask.
 */
function blendCropIntoCanvas(dstCanvas, patchCanvas, maskData, bounds) {
  const { x0, y0, cropW, cropH } = bounds;
  const width = dstCanvas.width;
  const dstCtx = dstCanvas.getContext('2d', { willReadFrequently: true });
  const dstImg = dstCtx.getImageData(x0, y0, cropW, cropH);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = cropW;
  tempCanvas.height = cropH;
  const tCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
  tCtx.drawImage(patchCanvas, 0, 0, cropW, cropH);
  const patchImg = tCtx.getImageData(0, 0, cropW, cropH);

  // Softly feather mask boundary (simple 3-pixel distance blur)
  const localMask = new Float32Array(cropW * cropH);
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      localMask[y * cropW + x] = maskData[(y0 + y) * width + (x0 + x)] > 127 ? 1 : 0;
    }
  }
  const feathered = new Float32Array(localMask);
  const rad = 3;
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      if (localMask[y * cropW + x] === 1) continue;
      let hit = 0;
      let cnt = 0;
      for (let dy = -rad; dy <= rad; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= cropH) continue;
        for (let dx = -rad; dx <= rad; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= cropW) continue;
          hit += localMask[ny * cropW + nx];
          cnt++;
        }
      }
      if (hit > 0) feathered[y * cropW + x] = Math.min(0.85, (hit / cnt) * 1.4);
    }
  }

  const d = dstImg.data;
  const p = patchImg.data;
  for (let i = 0; i < cropW * cropH; i++) {
    const a = feathered[i];
    if (a <= 0) continue;
    const idx = i * 4;
    d[idx] = Math.round(d[idx] * (1 - a) + p[idx] * a);
    d[idx + 1] = Math.round(d[idx + 1] * (1 - a) + p[idx + 1] * a);
    d[idx + 2] = Math.round(d[idx + 2] * (1 - a) + p[idx + 2] * a);
    d[idx + 3] = 255;
  }

  dstCtx.putImageData(dstImg, x0, y0);
  releaseCanvas(tempCanvas);
}

async function runLamaOnCrop(srcCanvas, maskData, bounds, onProgress, signal) {
  const { ort, session } = await getLamaSession(onProgress, signal);
  checkAbort(signal);

  onProgress?.({ phase: 'process', percent: 35, message: 'Preparing masked region for LaMa…' });

  const { x0, y0, cropW, cropH } = bounds;
  const width = srcCanvas.width;

  const img512 = document.createElement('canvas');
  img512.width = MODEL_SIZE;
  img512.height = MODEL_SIZE;
  const iCtx = img512.getContext('2d', { willReadFrequently: true });
  iCtx.drawImage(srcCanvas, x0, y0, cropW, cropH, 0, 0, MODEL_SIZE, MODEL_SIZE);
  const rgbData = iCtx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = cropW;
  maskCanvas.height = cropH;
  const mCtx = maskCanvas.getContext('2d');
  const mImg = mCtx.createImageData(cropW, cropH);
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const v = maskData[(y0 + y) * width + (x0 + x)] > 127 ? 255 : 0;
      const idx = (y * cropW + x) * 4;
      mImg.data[idx] = v;
      mImg.data[idx + 1] = v;
      mImg.data[idx + 2] = v;
      mImg.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);

  const mask512 = document.createElement('canvas');
  mask512.width = MODEL_SIZE;
  mask512.height = MODEL_SIZE;
  mask512.getContext('2d').drawImage(maskCanvas, 0, 0, MODEL_SIZE, MODEL_SIZE);
  const m512Data = mask512.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data;

  // Build NCHW tensors
  const imgArr = new Float32Array(3 * MODEL_SIZE * MODEL_SIZE);
  const mskArr = new Float32Array(MODEL_SIZE * MODEL_SIZE);
  const area = MODEL_SIZE * MODEL_SIZE;

  for (let i = 0; i < area; i++) {
    const p = i * 4;
    imgArr[i] = rgbData[p] / 255.0;
    imgArr[area + i] = rgbData[p + 1] / 255.0;
    imgArr[area * 2 + i] = rgbData[p + 2] / 255.0;
    mskArr[i] = m512Data[p] > 100 ? 1.0 : 0.0;
  }

  const imageTensor = new ort.Tensor('float32', imgArr, [1, 3, MODEL_SIZE, MODEL_SIZE]);
  const maskTensor = new ort.Tensor('float32', mskArr, [1, 1, MODEL_SIZE, MODEL_SIZE]);

  onProgress?.({ phase: 'process', percent: 60, message: 'Running LaMa ONNX inference on device…' });

  const inputNames = session.inputNames;
  const feeds = {
    [inputNames[0] || 'image']: imageTensor,
    [inputNames[1] || 'mask']: maskTensor,
  };
  const outputMap = await session.run(feeds);
  checkAbort(signal);

  const outTensor = outputMap[session.outputNames[0]];
  const outData = outTensor.data;
  const maxVal = outData[0] > 2 || outData[area] > 2 ? 1 : 255;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = MODEL_SIZE;
  outCanvas.height = MODEL_SIZE;
  const oCtx = outCanvas.getContext('2d');
  const oImg = oCtx.createImageData(MODEL_SIZE, MODEL_SIZE);

  for (let i = 0; i < area; i++) {
    const p = i * 4;
    oImg.data[p] = Math.max(0, Math.min(255, Math.round(outData[i] * maxVal)));
    oImg.data[p + 1] = Math.max(0, Math.min(255, Math.round(outData[area + i] * maxVal)));
    oImg.data[p + 2] = Math.max(0, Math.min(255, Math.round(outData[area * 2 + i] * maxVal)));
    oImg.data[p + 3] = 255;
  }
  oCtx.putImageData(oImg, 0, 0);

  releaseCanvas(img512);
  releaseCanvas(maskCanvas);
  releaseCanvas(mask512);

  return outCanvas;
}

export async function runInpaint(files, options = {}, onProgress, signal) {
  const file = files[0];
  const maskData = options.maskData;
  const engineMode = options.engineMode || 'lama';
  const fmt = options.format === 'jpg' ? 'jpg' : 'png';

  let srcCanvas = null;
  let patchCanvas = null;

  try {
    srcCanvas = await fileToCanvas(file);
    checkAbort(signal);

    if (!maskData || maskData.length !== srcCanvas.width * srcCanvas.height) {
      throw new Error('Paint over the area you want to remove before processing.');
    }

    const bounds = getMaskBounds(maskData, srcCanvas.width, srcCanvas.height);
    if (!bounds) {
      throw new Error('No masked area detected. Brush over the object or mark first.');
    }

    let note = '';

    if (engineMode === 'lama') {
      try {
        patchCanvas = await runLamaOnCrop(srcCanvas, maskData, bounds, onProgress, signal);
        blendCropIntoCanvas(srcCanvas, patchCanvas, maskData, bounds);
        note = 'Removed with LaMa ONNX model and blended at original resolution.';
      } catch (lamaErr) {
        if (lamaErr?.name === 'AbortError') throw lamaErr;
        throw new Error(
          `Could not run the LaMa ONNX model (${lamaErr.message}). Switch Engine to "Fast Local Patch" for offline removal of small marks, or check your connection.`
        );
      }
    } else {
      onProgress?.({ phase: 'process', percent: 45, message: 'Inpainting masked region locally…' });
      const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
      const { x0, y0, cropW, cropH } = bounds;
      const cropImg = ctx.getImageData(x0, y0, cropW, cropH);
      const localMask = new Uint8Array(cropW * cropH);
      for (let y = 0; y < cropH; y++) {
        for (let x = 0; x < cropW; x++) {
          localMask[y * cropW + x] = maskData[(y0 + y) * srcCanvas.width + (x0 + x)];
        }
      }
      const worker = getImageWorker();
      const resultImg = await worker.inpaintDiffusion(
        Comlink.transfer(cropImg, [cropImg.data.buffer]),
        Comlink.transfer(localMask, [localMask.buffer])
      );
      checkAbort(signal);
      ctx.putImageData(resultImg, x0, y0);
      note = 'Removed with local diffusion inpainting (best for small marks and smooth backgrounds).';
    }

    onProgress?.({ phase: 'process', percent: 94, message: 'Encoding final image…' });
    const mime = extToMime(fmt);
    const blob = await canvasToBlob(srcCanvas, mime, 0.94);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, 'cleaned', fmt),
        blob,
        size: blob.size,
        width: srcCanvas.width,
        height: srcCanvas.height,
        mime,
        note,
      },
    ];
  } finally {
    releaseCanvas(srcCanvas);
    releaseCanvas(patchCanvas);
  }
}
