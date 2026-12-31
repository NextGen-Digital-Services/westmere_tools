import Pica from 'pica';
import { fileToCanvas, checkCanvasSize, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime, getExtension } from '../../utils/format';

let picaInstance = null;

function getPica() {
  if (!picaInstance) {
    picaInstance = Pica({ features: ['js', 'wasm', 'cib'] });
  }
  return picaInstance;
}

function resolveFormat(file, requested) {
  if (requested && requested !== 'auto') return requested === 'jpeg' ? 'jpg' : requested;
  const ext = getExtension(file.name);
  if (['jpg', 'jpeg'].includes(ext)) return 'jpg';
  if (['png', 'webp', 'avif'].includes(ext)) return ext;
  return 'png';
}

export function computeTargetRect(srcW, srcH, options) {
  const mode = options.mode || 'dimensions';
  if (mode === 'percent') {
    const pct = Math.max(1, Math.min(800, Number(options.percent) || 100));
    const w = Math.max(1, Math.round((srcW * pct) / 100));
    const h = Math.max(1, Math.round((srcH * pct) / 100));
    return { targetW: w, targetH: h, sx: 0, sy: 0, sw: srcW, sh: srcH, dx: 0, dy: 0, dw: w, dh: h };
  }

  let reqW = Number(options.width) || 0;
  let reqH = Number(options.height) || 0;
  const lock = options.lockRatio !== false;
  const fit = options.fit || 'fit';

  if (reqW <= 0 && reqH <= 0) {
    reqW = srcW;
    reqH = srcH;
  } else if (reqW > 0 && reqH <= 0) {
    reqH = Math.max(1, Math.round((reqW / srcW) * srcH));
  } else if (reqH > 0 && reqW <= 0) {
    reqW = Math.max(1, Math.round((reqH / srcH) * srcW));
  } else if (lock && fit === 'fit') {
    const scale = Math.min(reqW / srcW, reqH / srcH);
    reqW = Math.max(1, Math.round(srcW * scale));
    reqH = Math.max(1, Math.round(srcH * scale));
  }

  if (fit === 'fill') {
    const srcRatio = srcW / srcH;
    const dstRatio = reqW / reqH;
    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcRatio > dstRatio) {
      sw = srcH * dstRatio;
      sx = (srcW - sw) / 2;
    } else {
      sh = srcW / dstRatio;
      sy = (srcH - sh) / 2;
    }
    return { targetW: reqW, targetH: reqH, sx, sy, sw, sh, dx: 0, dy: 0, dw: reqW, dh: reqH };
  }

  // Fit or Stretch
  return { targetW: reqW, targetH: reqH, sx: 0, sy: 0, sw: srcW, sh: srcH, dx: 0, dy: 0, dw: reqW, dh: reqH };
}

export async function runResize(files, options, onProgress, signal) {
  const results = [];
  const pica = getPica();
  const total = files.length;

  for (let i = 0; i < total; i++) {
    checkAbort(signal);
    const file = files[i];
    const fmt = resolveFormat(file, options.format);
    const quality = (Number(options.quality) || 90) / 100;
    const bgColor = fmt === 'jpg' ? options.bgColor || '#FFFFFF' : null;

    let srcCanvas = null;
    let cropCanvas = null;
    let outCanvas = null;

    try {
      onProgress?.({
        percent: Math.round((i / total) * 100),
        message: `Resizing ${file.name} (${i + 1}/${total})…`,
        fileIndex: i,
        fileStatus: 'processing',
      });

      srcCanvas = await fileToCanvas(file, bgColor);
      checkAbort(signal);

      const rect = computeTargetRect(srcCanvas.width, srcCanvas.height, options);
      const limit = checkCanvasSize(rect.targetW, rect.targetH);
      if (!limit.ok) {
        throw new Error(limit.reason);
      }

      // If fill/cover cropped the source, extract crop region first
      let inputCanvas = srcCanvas;
      if (rect.sx !== 0 || rect.sy !== 0 || rect.sw !== srcCanvas.width || rect.sh !== srcCanvas.height) {
        cropCanvas = document.createElement('canvas');
        cropCanvas.width = Math.max(1, Math.round(rect.sw));
        cropCanvas.height = Math.max(1, Math.round(rect.sh));
        const cCtx = cropCanvas.getContext('2d');
        if (bgColor) {
          cCtx.fillStyle = bgColor;
          cCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
        }
        cCtx.drawImage(srcCanvas, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, cropCanvas.width, cropCanvas.height);
        inputCanvas = cropCanvas;
      }

      outCanvas = document.createElement('canvas');
      outCanvas.width = rect.targetW;
      outCanvas.height = rect.targetH;

      await pica.resize(inputCanvas, outCanvas, {
        alpha: fmt !== 'jpg',
        quality: 3,
      });

      checkAbort(signal);

      const mime = extToMime(fmt);
      const blob = await canvasToBlob(outCanvas, mime, quality);

      results.push({
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, `${rect.targetW}x${rect.targetH}`, fmt),
        blob,
        size: blob.size,
        width: rect.targetW,
        height: rect.targetH,
        mime,
      });

      onProgress?.({
        percent: Math.round(((i + 1) / total) * 100),
        message: `Resized ${file.name}`,
        fileIndex: i,
        fileStatus: 'done',
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      results.push({
        ok: false,
        sourceName: file.name,
        sourceSize: file.size,
        error: err?.message || 'Failed to resize this image.',
      });
      onProgress?.({
        percent: Math.round(((i + 1) / total) * 100),
        message: `Error on ${file.name}`,
        fileIndex: i,
        fileStatus: 'error',
        error: err?.message || 'Failed to resize this image.',
      });
    } finally {
      releaseCanvas(srcCanvas);
      releaseCanvas(cropCanvas);
      releaseCanvas(outCanvas);
    }
  }

  return results;
}
