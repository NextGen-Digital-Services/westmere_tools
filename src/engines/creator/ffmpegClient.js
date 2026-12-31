/**
 * Lazy, self-hosted ffmpeg.wasm client wrapper.
 * - Loads core files strictly from `/ffmpeg/ffmpeg-core.js` & `/ffmpeg/ffmpeg-core.wasm` (zero CDN).
 * - Reports real progress and supports Cancel via `terminate()` so a second job runs cleanly afterwards.
 * - Always cleans up virtual filesystem files in `finally`.
 * - Probes duration, resolution, codec, and audio presence before processing.
 */
import { PLATFORMS } from '../../config/platforms';
import { parseFfmpegProbe } from './creatorHelpers';

let ffInstance = null;
let loadPromise = null;

export function getMediaFileLimit() {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return {
    isMobile,
    maxBytes: isMobile ? PLATFORMS.mediaLimits.mobileMaxBytes : PLATFORMS.mediaLimits.desktopMaxBytes,
    label: isMobile ? '75 MB (mobile)' : '250 MB (desktop)',
  };
}

export async function getFfmpeg(onLog, onProgress) {
  if (ffInstance) return ffInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const { FFmpeg } = await import('@ffmpeg/ffmpeg');
    const ff = new FFmpeg();
    ff.on('log', ({ message }) => {
      if (typeof onLog === 'function') onLog(message);
    });
    ff.on('progress', ({ progress }) => {
      if (typeof onProgress === 'function') {
        onProgress(Math.max(0, Math.min(100, Math.round((progress || 0) * 100))));
      }
    });
    await ff.load({
      coreURL: '/ffmpeg/ffmpeg-core.js',
      wasmURL: '/ffmpeg/ffmpeg-core.wasm',
    });
    ffInstance = ff;
    return ff;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null;
    throw err;
  }
}

export function cancelFfmpeg() {
  if (ffInstance) {
    try {
      ffInstance.terminate();
    } catch {}
    ffInstance = null;
  }
  loadPromise = null;
}

async function safeDelete(ff, name) {
  try {
    await ff.deleteFile(name);
  } catch {}
}

export async function runFfmpegJob({
  inputFile,
  outputExt,
  argsBuilder,
  onProgress,
  onStatus,
  requireAudio = false,
}) {
  const limit = getMediaFileLimit();
  if (inputFile.size > limit.maxBytes) {
    throw new Error(
      `File (${(inputFile.size / 1048576).toFixed(1)} MB) exceeds the ${limit.label} browser limit. Try trimming or using a smaller file.`
    );
  }

  let logs = '';
  const logHandler = (msg) => {
    logs += `${msg}\n`;
  };

  onStatus?.('Loading self-hosted ffmpeg.wasm core…');
  const ff = await getFfmpeg(logHandler, onProgress);

  const safeIn = `in_${Date.now()}_${(inputFile.name || 'media').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const safeOut = `out_${Date.now()}.${outputExt}`;

  try {
    onStatus?.('Inspecting media metadata…');
    const bytes = new Uint8Array(await inputFile.arrayBuffer());
    await ff.writeFile(safeIn, bytes);

    // Probe input by running ffmpeg -i (exits non-zero intentionally with no output)
    logs = '';
    try {
      await ff.exec(['-i', safeIn]);
    } catch {}
    const probe = parseFfmpegProbe(logs);

    if (!probe.hasVideo && !probe.hasAudio && probe.duration === null) {
      throw new Error('Could not read this file. It may be corrupt or use an unsupported format/codec.');
    }
    if (requireAudio && !probe.hasAudio) {
      throw new Error('This video has NO audio track.');
    }

    onStatus?.('Processing on device…');
    const args = argsBuilder({ input: safeIn, output: safeOut, probe });
    await ff.exec(args);

    const outData = await ff.readFile(safeOut);
    if (!outData || outData.byteLength === 0) {
      throw new Error('FFmpeg produced an empty output file. Check codec or trim settings.');
    }

    const mimeMap = {
      mp4: 'video/mp4',
      gif: 'image/gif',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      aac: 'audio/aac',
      m4a: 'audio/mp4',
    };
    const blob = new Blob([outData.buffer], { type: mimeMap[outputExt] || 'application/octet-stream' });
    return { blob, probe, size: blob.size };
  } catch (err) {
    if (/out of memory|oom|allocation failed/i.test(err?.message || '')) {
      throw new Error('Out of browser memory while processing. Try a lower resolution, shorter clip, or close other tabs.');
    }
    throw err;
  } finally {
    await safeDelete(ff, safeIn);
    await safeDelete(ff, safeOut);
  }
}
