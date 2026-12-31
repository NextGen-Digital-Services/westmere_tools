import * as Comlink from 'comlink';
import { getImageWorker, resetImageWorker } from '../../workers/workerClient';
import { fileToImageData, detectTransparency } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime, getExtension } from '../../utils/format';

function resolveTargetFormat(file, requestedFormat) {
  if (requestedFormat && requestedFormat !== 'auto') {
    return requestedFormat === 'jpeg' ? 'jpg' : requestedFormat;
  }
  const ext = getExtension(file.name);
  if (ext === 'jpeg' || ext === 'jpg') return 'jpg';
  if (ext === 'png') return 'png';
  if (ext === 'webp') return 'webp';
  if (ext === 'avif') return 'avif';
  if (file.type === 'image/jpeg') return 'jpg';
  if (file.type === 'image/webp') return 'webp';
  if (file.type === 'image/avif') return 'avif';
  return 'png';
}

export async function runCompressOrConvert(files, options, onProgress, signal, mode = 'compress') {
  const results = [];
  const total = files.length;

  for (let i = 0; i < total; i++) {
    checkAbort(signal);
    const file = files[i];
    const fileBaseProgress = (i / total) * 100;
    const fileSlice = 100 / total;

    try {
      onProgress?.({
        percent: Math.round(fileBaseProgress),
        message: `Decoding ${file.name} (${i + 1}/${total})…`,
        fileIndex: i,
        fileStatus: 'processing',
      });

      const imageData = await fileToImageData(file);
      checkAbort(signal);

      const targetFormat = resolveTargetFormat(file, options.format);
      const bgColor = options.bgColor || '#FFFFFF';
      const hasAlpha = detectTransparency(imageData);
      const targetKb = Number(options.targetKb);

      let blob;
      let note = '';
      const worker = getImageWorker();

      if (mode === 'compress' && Number.isFinite(targetKb) && targetKb > 0) {
        onProgress?.({
          percent: Math.round(fileBaseProgress + fileSlice * 0.25),
          message: `Targeting ${targetKb} KB for ${file.name}…`,
          fileIndex: i,
        });

        const res = await worker.encodeToTargetKb(
          Comlink.transfer(imageData, [imageData.data.buffer]),
          targetFormat,
          targetKb,
          bgColor,
          Comlink.proxy((stepPct) => {
            onProgress?.({
              percent: Math.round(fileBaseProgress + fileSlice * (0.25 + 0.7 * (stepPct / 100))),
              message: `Optimizing ${file.name} (${stepPct}%)…`,
              fileIndex: i,
            });
          })
        );
        blob = new Blob([res.buffer], { type: extToMime(targetFormat) });
        if (targetFormat === 'png') {
          note = 'PNG is lossless; switch to WebP or AVIF to hit a smaller target KB.';
        } else if (res.exact) {
          note = `Matched target at quality ${res.usedQuality}.`;
        } else {
          note = `Closest achievable at quality ${res.usedQuality} (${Math.round(blob.size / 1024)} KB).`;
        }
      } else {
        onProgress?.({
          percent: Math.round(fileBaseProgress + fileSlice * 0.35),
          message: `Encoding ${file.name} as ${targetFormat.toUpperCase()}…`,
          fileIndex: i,
        });

        const quality = Number.isFinite(Number(options.quality)) ? Number(options.quality) : 85;
        const buf = await worker.encodeImageData(
          Comlink.transfer(imageData, [imageData.data.buffer]),
          targetFormat,
          quality,
          bgColor
        );
        blob = new Blob([buf], { type: extToMime(targetFormat) });
        if (targetFormat === 'jpg' && hasAlpha) {
          note = `Transparency flattened onto ${bgColor}.`;
        }
      }

      checkAbort(signal);

      const suffix = mode === 'compress' ? 'compressed' : '';
      const outName = buildOutputName(file.name, suffix, targetFormat);

      results.push({
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: outName,
        blob,
        size: blob.size,
        width: imageData.width,
        height: imageData.height,
        mime: extToMime(targetFormat),
        note,
      });

      onProgress?.({
        percent: Math.round(((i + 1) / total) * 100),
        message: `Finished ${file.name}`,
        fileIndex: i,
        fileStatus: 'done',
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        resetImageWorker();
        throw err;
      }
      results.push({
        ok: false,
        sourceName: file.name,
        sourceSize: file.size,
        error: err?.message || 'Failed to process this file.',
      });
      onProgress?.({
        percent: Math.round(((i + 1) / total) * 100),
        message: `Error on ${file.name}`,
        fileIndex: i,
        fileStatus: 'error',
        error: err?.message || 'Failed to process this file.',
      });
    }
  }

  return results;
}
