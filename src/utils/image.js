/**
 * Shared browser image decoding, EXIF orientation handling, canvas limit checks,
 * and safe resource cleanup helpers.
 */

export function getDeviceCanvasLimits() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  // Conservative safe limits to avoid silent blank canvases on mobile Safari / desktop GPUs
  const maxDimension = isIOS ? 4096 : 16384;
  const maxArea = isIOS ? 16_777_216 : 67_108_864; // 16MP iOS, 64MP desktop
  return { maxDimension, maxArea, isIOS };
}

export function checkCanvasSize(width, height) {
  const { maxDimension, maxArea } = getDeviceCanvasLimits();
  if (width <= 0 || height <= 0) {
    return { ok: false, reason: 'Output dimensions must be greater than zero.' };
  }
  if (width > maxDimension || height > maxDimension) {
    return {
      ok: false,
      reason: `Output size (${width} × ${height}px) exceeds this browser's safe canvas limit of ${maxDimension}px per side. Try a smaller scale or resize the image first.`,
    };
  }
  if (width * height > maxArea) {
    const mp = (maxArea / 1_000_000).toFixed(0);
    return {
      ok: false,
      reason: `Output area (${((width * height) / 1_000_000).toFixed(1)} MP) exceeds this browser's safe limit of ${mp} MP. Choose 2× or downscale the input first.`,
    };
  }
  return { ok: true };
}

export function isHeicFile(file) {
  const name = (file?.name || '').toLowerCase();
  const type = (file?.type || '').toLowerCase();
  return type === 'image/heic' || type === 'image/heif' || name.endsWith('.heic') || name.endsWith('.heif');
}

export function isSvgFile(file) {
  const name = (file?.name || '').toLowerCase();
  const type = (file?.type || '').toLowerCase();
  return type === 'image/svg+xml' || name.endsWith('.svg');
}

/**
 * Decode a File/Blob honoring EXIF orientation.
 * Returns { source, width, height, close } so callers always release GPU/memory.
 */
export async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => {
          try {
            bitmap.close();
          } catch {}
        },
      };
    } catch {
      // Fallback to <img> element (needed for SVG or older engines)
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      URL.revokeObjectURL(url);
      if (!w || !h) {
        reject(new Error('This image has zero width or height and may be corrupt.'));
        return;
      }
      resolve({
        source: img,
        width: w,
        height: h,
        close: () => {
          img.src = '';
        },
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode this image. It may be corrupt or in an unsupported format.'));
    };
    img.src = url;
  });
}

/**
 * Extract ImageData from a File/Blob with EXIF orientation respected.
 */
export async function fileToImageData(file) {
  const decoded = await decodeImage(file);
  try {
    const limit = checkCanvasSize(decoded.width, decoded.height);
    if (!limit.ok) throw new Error(limit.reason);

    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(decoded.source, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
    return imageData;
  } finally {
    decoded.close();
  }
}

export async function fileToCanvas(file, bgColor = null) {
  const decoded = await decodeImage(file);
  try {
    const limit = checkCanvasSize(decoded.width, decoded.height);
    if (!limit.ok) throw new Error(limit.reason);

    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(decoded.source, 0, 0);
    return canvas;
  } finally {
    decoded.close();
  }
}

export function imageDataToCanvas(imageData) {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png', quality = 0.9) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode ${type}. Try PNG or JPEG instead.`));
          return;
        }
        resolve(blob);
      },
      type,
      quality
    );
  });
}

export async function readImageDimensions(file) {
  if (isHeicFile(file)) {
    return { width: null, height: null, isHeic: true };
  }
  if (isSvgFile(file)) {
    try {
      const text = await file.text();
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      const parserErr = doc.querySelector('parsererror');
      if (parserErr) {
        throw new Error('This SVG file contains invalid XML and cannot be parsed.');
      }
      const svg = doc.documentElement;
      const wAttr = parseFloat(svg.getAttribute('width') || '');
      const hAttr = parseFloat(svg.getAttribute('height') || '');
      if (Number.isFinite(wAttr) && Number.isFinite(hAttr) && wAttr > 0 && hAttr > 0) {
        return { width: Math.round(wAttr), height: Math.round(hAttr) };
      }
      const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
        return { width: Math.round(vb[2]), height: Math.round(vb[3]) };
      }
      return { width: 512, height: 512 };
    } catch (err) {
      throw new Error(err.message || 'Could not read this SVG file.');
    }
  }
  const decoded = await decodeImage(file);
  const dims = { width: decoded.width, height: decoded.height };
  decoded.close();
  return dims;
}

export function detectTransparency(imageData) {
  const data = imageData.data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true;
  }
  return false;
}

export function supportsSharedArrayBuffer() {
  return typeof SharedArrayBuffer !== 'undefined' && Boolean(self.crossOriginIsolated);
}

export function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function releaseCanvas(canvas) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}
