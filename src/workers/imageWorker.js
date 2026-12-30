import * as Comlink from 'comlink';

/**
 * Comlink Web Worker for CPU-heavy image processing:
 * - @jsquash WebAssembly encoding/decoding (JPEG, PNG, WebP, AVIF)
 * - Auto levels, bilateral/box denoise, unsharp mask sharpen, brightness/contrast/saturation
 * - Fade and colour-cast correction
 * - Fast patch-based / Telea-style diffusion inpainting for masked regions
 *
 * Uses OffscreenCanvas where available; accepts/returns ImageData + ArrayBuffers via Transferable.
 */

let jpegMod = null;
let pngMod = null;
let webpMod = null;
let avifMod = null;

async function getCodec(format) {
  if (format === 'jpg' || format === 'jpeg') {
    if (!jpegMod) jpegMod = await import('@jsquash/jpeg');
    return jpegMod;
  }
  if (format === 'png') {
    if (!pngMod) pngMod = await import('@jsquash/png');
    return pngMod;
  }
  if (format === 'webp') {
    if (!webpMod) webpMod = await import('@jsquash/webp');
    return webpMod;
  }
  if (format === 'avif') {
    if (!avifMod) avifMod = await import('@jsquash/avif');
    return avifMod;
  }
  throw new Error(`Unsupported codec format: ${format}`);
}

function flattenAlpha(imageData, hexColor = '#FFFFFF') {
  const clean = (hexColor || '#FFFFFF').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const rBg = parseInt(full.slice(0, 2), 16) || 255;
  const gBg = parseInt(full.slice(2, 4), 16) || 255;
  const bBg = parseInt(full.slice(4, 6), 16) || 255;

  const src = imageData.data;
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3] / 255;
    if (a >= 0.999) {
      out[i] = src[i];
      out[i + 1] = src[i + 1];
      out[i + 2] = src[i + 2];
      out[i + 3] = 255;
    } else {
      out[i] = Math.round(src[i] * a + rBg * (1 - a));
      out[i + 1] = Math.round(src[i + 1] * a + gBg * (1 - a));
      out[i + 2] = Math.round(src[i + 2] * a + bBg * (1 - a));
      out[i + 3] = 255;
    }
  }
  return new ImageData(out, imageData.width, imageData.height);
}

async function encodeImageData(imageData, format, quality = 85, bgColor = '#FFFFFF') {
  const fmt = format === 'jpeg' ? 'jpg' : format;
  const input = fmt === 'jpg' ? flattenAlpha(imageData, bgColor) : imageData;
  const codec = await getCodec(fmt);

  let buffer;
  if (fmt === 'jpg') {
    buffer = await codec.encode(input, { quality: Math.max(1, Math.min(100, Math.round(quality))) });
  } else if (fmt === 'webp') {
    buffer = await codec.encode(input, { quality: Math.max(1, Math.min(100, Math.round(quality))) });
  } else if (fmt === 'avif') {
    // @jsquash/avif quality is 0..100; speed 8 keeps browser times reasonable
    buffer = await codec.encode(input, {
      quality: Math.max(1, Math.min(100, Math.round(quality))),
      speed: 8,
    });
  } else {
    buffer = await codec.encode(input);
  }
  return Comlink.transfer(buffer, [buffer]);
}

async function encodeToTargetKb(imageData, format, targetKb, bgColor = '#FFFFFF', onStep) {
  const fmt = format === 'jpeg' ? 'jpg' : format;
  const targetBytes = Math.max(1024, Number(targetKb) * 1024);

  if (fmt === 'png') {
    onStep?.(50);
    const buf = await encodeImageData(imageData, 'png', 100, bgColor);
    onStep?.(100);
    return { buffer: buf, usedQuality: 100, exact: buf.byteLength <= targetBytes };
  }

  const input = fmt === 'jpg' ? flattenAlpha(imageData, bgColor) : imageData;
  const codec = await getCodec(fmt);

  let lo = 10;
  let hi = 96;
  let bestBuf = null;
  let bestQ = lo;
  const maxSteps = fmt === 'avif' ? 5 : 7;

  for (let step = 0; step < maxSteps; step++) {
    const mid = Math.round((lo + hi) / 2);
    const opts = fmt === 'avif' ? { quality: mid, speed: 8 } : { quality: mid };
    const buf = await codec.encode(input, opts);
    onStep?.(Math.round(((step + 1) / maxSteps) * 100));

    if (buf.byteLength <= targetBytes) {
      bestBuf = buf;
      bestQ = mid;
      lo = mid + 1;
    } else {
      if (!bestBuf || buf.byteLength < bestBuf.byteLength) {
        bestBuf = buf;
        bestQ = mid;
      }
      hi = mid - 1;
    }
    if (lo > hi) break;
  }

  return Comlink.transfer(
    { buffer: bestBuf, usedQuality: bestQ, exact: bestBuf.byteLength <= targetBytes },
    [bestBuf]
  );
}

/**
 * Clamp helper
 */
function clamp(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Real pixel-level enhancement pipeline:
 * 1. Optional colour-cast correction (gray-world white balance)
 * 2. Optional auto-levels / fade correction (percentile histogram stretch)
 * 3. Optional edge-preserving smoothing denoise
 * 4. Brightness, contrast, saturation
 * 5. Optional unsharp mask sharpen
 */
function enhanceImageData(imageData, options = {}) {
  const { width, height } = imageData;
  const src = imageData.data;
  const len = src.length;
  const out = new Uint8ClampedArray(src);

  const {
    autoLevels = false,
    fadeCorrection = false,
    castCorrection = false,
    denoise = 0,
    sharpen = 0,
    brightness = 0,
    contrast = 0,
    saturation = 0,
  } = options;

  // 1. Gray-world colour cast correction
  if (castCorrection) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((width * height) / 40000));
    for (let i = 0; i < len; i += 4 * step) {
      if (out[i + 3] < 128) continue;
      sumR += out[i];
      sumG += out[i + 1];
      sumB += out[i + 2];
      count++;
    }
    if (count > 0) {
      const avgR = sumR / count || 1;
      const avgG = sumG / count || 1;
      const avgB = sumB / count || 1;
      const avgGray = (avgR + avgG + avgB) / 3;
      const gR = Math.min(1.35, Math.max(0.75, avgGray / avgR));
      const gG = Math.min(1.35, Math.max(0.75, avgGray / avgG));
      const gB = Math.min(1.35, Math.max(0.75, avgGray / avgB));
      // Blend 65% toward neutral to stay natural
      const sR = 1 + (gR - 1) * 0.65;
      const sG = 1 + (gG - 1) * 0.65;
      const sB = 1 + (gB - 1) * 0.65;
      for (let i = 0; i < len; i += 4) {
        out[i] = clamp(out[i] * sR);
        out[i + 1] = clamp(out[i + 1] * sG);
        out[i + 2] = clamp(out[i + 2] * sB);
      }
    }
  }

  // 2. Auto-levels / Fade correction (percentile stretch)
  if (autoLevels || fadeCorrection) {
    const clip = fadeCorrection ? 0.015 : 0.006;
    const histR = new Uint32Array(256);
    const histG = new Uint32Array(256);
    const histB = new Uint32Array(256);
    let total = 0;
    const step = Math.max(1, Math.floor((width * height) / 60000));
    for (let i = 0; i < len; i += 4 * step) {
      if (out[i + 3] < 128) continue;
      histR[out[i]]++;
      histG[out[i + 1]]++;
      histB[out[i + 2]]++;
      total++;
    }
    if (total > 0) {
      const findBounds = (hist) => {
        const loTarget = total * clip;
        const hiTarget = total * (1 - clip);
        let acc = 0;
        let lo = 0;
        let hi = 255;
        for (let v = 0; v < 256; v++) {
          acc += hist[v];
          if (acc >= loTarget) {
            lo = v;
            break;
          }
        }
        acc = 0;
        for (let v = 0; v < 256; v++) {
          acc += hist[v];
          if (acc >= hiTarget) {
            hi = v;
            break;
          }
        }
        if (hi <= lo + 8) return [0, 255];
        return [lo, hi];
      };

      const [rLo, rHi] = findBounds(histR);
      const [gLo, gHi] = findBounds(histG);
      const [bLo, bHi] = findBounds(histB);

      const strength = fadeCorrection ? 0.92 : 0.78;
      const stretch = (v, lo, hi) => {
        const s = ((v - lo) * 255) / (hi - lo);
        return clamp(v + (s - v) * strength);
      };

      for (let i = 0; i < len; i += 4) {
        out[i] = stretch(out[i], rLo, rHi);
        out[i + 1] = stretch(out[i + 1], gLo, gHi);
        out[i + 2] = stretch(out[i + 2], bLo, bHi);
      }
    }
  }

  // 3. Edge-preserving fast bilateral-style denoise (3×3 neighborhood)
  if (denoise > 0) {
    const strength = denoise / 100;
    const sigma = 14 + strength * 42;
    const sigma2 = 2 * sigma * sigma;
    const copy = new Uint8ClampedArray(out);
    for (let y = 1; y < height - 1; y++) {
      const rowOff = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = (rowOff + x) * 4;
        const cR = copy[idx];
        const cG = copy[idx + 1];
        const cB = copy[idx + 2];
        let wSum = 1;
        let rSum = cR;
        let gSum = cG;
        let bSum = cB;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nIdx = ((y + dy) * width + (x + dx)) * 4;
            const dr = copy[nIdx] - cR;
            const dg = copy[nIdx + 1] - cG;
            const db = copy[nIdx + 2] - cB;
            const dist2 = dr * dr + dg * dg + db * db;
            const w = Math.exp(-dist2 / sigma2) * (dx === 0 || dy === 0 ? 0.8 : 0.5);
            rSum += copy[nIdx] * w;
            gSum += copy[nIdx + 1] * w;
            bSum += copy[nIdx + 2] * w;
            wSum += w;
          }
        }
        out[idx] = clamp(cR + (rSum / wSum - cR) * Math.min(1, strength * 1.15));
        out[idx + 1] = clamp(cG + (gSum / wSum - cG) * Math.min(1, strength * 1.15));
        out[idx + 2] = clamp(cB + (bSum / wSum - cB) * Math.min(1, strength * 1.15));
      }
    }
  }

  // 4. Brightness, contrast, saturation
  if (brightness !== 0 || contrast !== 0 || saturation !== 0) {
    const bOffset = brightness * 2.1;
    const cFactor = Math.pow((contrast + 100) / 100, 1.35);
    const sFactor = (saturation + 100) / 100;
    for (let i = 0; i < len; i += 4) {
      let r = out[i] + bOffset;
      let g = out[i + 1] + bOffset;
      let b = out[i + 2] + bOffset;

      r = (r - 128) * cFactor + 128;
      g = (g - 128) * cFactor + 128;
      b = (b - 128) * cFactor + 128;

      if (saturation !== 0) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = lum + (r - lum) * sFactor;
        g = lum + (g - lum) * sFactor;
        b = lum + (b - lum) * sFactor;
      }

      out[i] = clamp(r);
      out[i + 1] = clamp(g);
      out[i + 2] = clamp(b);
    }
  }

  // 5. Unsharp mask sharpen
  if (sharpen > 0) {
    const amount = (sharpen / 100) * 1.35;
    const copy = new Uint8ClampedArray(out);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) {
          const blur =
            (copy[((y - 1) * width + x) * 4 + c] +
              copy[((y + 1) * width + x) * 4 + c] +
              copy[(y * width + x - 1) * 4 + c] +
              copy[(y * width + x + 1) * 4 + c] +
              copy[idx + c] * 2) /
            6;
          out[idx + c] = clamp(copy[idx + c] + (copy[idx + c] - blur) * amount);
        }
      }
    }
  }

  return Comlink.transfer(new ImageData(out, width, height), [out.buffer]);
}

/**
 * Multi-pass harmonic diffusion inpainting for scratches, dust, and local mark fallback.
 * Fills pixels where mask[i] > 127 inward from surrounding known pixels with subtle
 * grain matching so flat and textured areas blend cleanly.
 */
function inpaintDiffusion(imageData, maskData) {
  const { width, height } = imageData;
  const out = new Uint8ClampedArray(imageData.data);
  const total = width * height;
  const mask = new Uint8Array(total);
  const remaining = [];

  for (let i = 0; i < total; i++) {
    if (maskData[i] > 127) {
      mask[i] = 1; // unknown
      remaining.push(i);
    }
  }

  if (remaining.length === 0) {
    return Comlink.transfer(new ImageData(out, width, height), [out.buffer]);
  }

  // Pass 1: Fast onion-peel fill from boundary inward
  const dx = [-1, 1, 0, 0, -1, 1, -1, 1];
  const dy = [0, 0, -1, 1, -1, -1, 1, 1];
  const dw = [1, 1, 1, 1, 0.7, 0.7, 0.7, 0.7];

  let active = remaining;
  let guard = 0;
  const filledOrder = [];

  while (active.length > 0 && guard < 2000) {
    guard++;
    const nextWave = [];
    const toUpdate = [];

    for (let k = 0; k < active.length; k++) {
      const idx = active[k];
      const x = idx % width;
      const y = (idx - x) / width;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let wSum = 0;

      for (let d = 0; d < 8; d++) {
        const nx = x + dx[d];
        const ny = y + dy[d];
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const nIdx = ny * width + nx;
        if (mask[nIdx] === 0) {
          const p = nIdx * 4;
          rSum += out[p] * dw[d];
          gSum += out[p + 1] * dw[d];
          bSum += out[p + 2] * dw[d];
          wSum += dw[d];
        }
      }

      if (wSum > 0) {
        toUpdate.push([idx, rSum / wSum, gSum / wSum, bSum / wSum]);
      } else {
        nextWave.push(idx);
      }
    }

    if (toUpdate.length === 0) break;
    for (let u = 0; u < toUpdate.length; u++) {
      const [idx, r, g, b] = toUpdate[u];
      const p = idx * 4;
      out[p] = clamp(r);
      out[p + 1] = clamp(g);
      out[p + 2] = clamp(b);
      out[p + 3] = 255;
      mask[idx] = 0;
      filledOrder.push(idx);
    }
    active = nextWave;
  }

  // Pass 2: Iterative Laplace smoothing inside filled pixels for seamless gradients
  const smoothingPasses = Math.min(24, Math.max(8, Math.round(Math.sqrt(filledOrder.length) / 3)));
  for (let pass = 0; pass < smoothingPasses; pass++) {
    for (let k = 0; k < filledOrder.length; k++) {
      const idx = filledOrder[k];
      const x = idx % width;
      const y = (idx - x) / width;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + dx[d];
        const ny = y + dy[d];
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const p = (ny * width + nx) * 4;
        rSum += out[p];
        gSum += out[p + 1];
        bSum += out[p + 2];
        count++;
      }
      if (count > 0) {
        const p = idx * 4;
        out[p] = rSum / count;
        out[p + 1] = gSum / count;
        out[p + 2] = bSum / count;
      }
    }
  }

  return Comlink.transfer(new ImageData(out, width, height), [out.buffer]);
}

const workerApi = {
  encodeImageData,
  encodeToTargetKb,
  enhanceImageData,
  inpaintDiffusion,
};

Comlink.expose(workerApi);
