import { buildOutputName, checkAbort, extToMime } from '../../utils/format';

export const HEIC_LICENSE = 'LGPL-3.0';

export async function runHeic(files, options = {}, onProgress, signal) {
  const results = [];
  const total = files.length;
  const fmt = options.format === 'png' ? 'png' : options.format === 'webp' ? 'webp' : 'jpg';
  const mime = extToMime(fmt);
  const quality = Math.max(0.1, Math.min(1, (Number(options.quality) || 90) / 100));

  onProgress?.({ percent: 5, message: 'Loading HEIC decoder…' });
  const { heicTo } = await import('heic-to');

  for (let i = 0; i < total; i++) {
    checkAbort(signal);
    const file = files[i];
    try {
      onProgress?.({
        percent: Math.round((i / total) * 100),
        message: `Converting ${file.name} (${i + 1}/${total})…`,
        fileIndex: i,
        fileStatus: 'processing',
      });

      const blob = await heicTo({
        blob: file,
        type: mime,
        ...(fmt === 'png' ? {} : { quality }),
      });

      checkAbort(signal);

      let width = null;
      let height = null;
      try {
        const bmp = await createImageBitmap(blob);
        width = bmp.width;
        height = bmp.height;
        bmp.close();
      } catch {}

      results.push({
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, '', fmt),
        blob,
        size: blob.size,
        width,
        height,
        mime,
      });

      onProgress?.({
        percent: Math.round(((i + 1) / total) * 100),
        message: `Converted ${file.name}`,
        fileIndex: i,
        fileStatus: 'done',
      });
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      results.push({
        ok: false,
        sourceName: file.name,
        sourceSize: file.size,
        error: err?.message || 'Could not decode this HEIC/HEIF file. It may be corrupt or unsupported.',
      });
      onProgress?.({
        percent: Math.round(((i + 1) / total) * 100),
        message: `Error on ${file.name}`,
        fileIndex: i,
        fileStatus: 'error',
        error: err?.message || 'Could not decode this HEIC/HEIF file.',
      });
    }
  }

  return results;
}
