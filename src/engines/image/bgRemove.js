/**
 * ISOLATED ENGINE — @imgly/background-removal (AGPL-3.0 licence)
 *
 * Kept strictly in its own module so it can be swapped for a MIT/Apache model
 * or a backend API inside src/services/processor.js without touching any UI code.
 */
import { checkAbort, buildOutputName } from '../../utils/format';

export const BG_REMOVE_LICENSE = 'AGPL-3.0';

export async function removeBackgroundCutout(file, options = {}, onProgress, signal) {
  checkAbort(signal);
  onProgress?.({ phase: 'model', percent: 2, message: 'Loading background removal engine…' });

  const { removeBackground } = await import('@imgly/background-removal');
  checkAbort(signal);

  const modelName = options.model || 'isnet_fp16';

  const cutoutBlob = await removeBackground(file, {
    model: modelName,
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => {
      if (signal?.aborted) return;
      const pct = total > 0 ? Math.round((current / total) * 100) : 0;
      const isFetch = /fetch|download/i.test(key);
      if (isFetch) {
        onProgress?.({
          phase: 'model',
          percent: pct,
          loaded: current,
          total,
          message: total > 0
            ? `Downloading segmentation model (${pct}%)…`
            : 'Downloading segmentation model…',
        });
      } else {
        onProgress?.({
          phase: 'process',
          percent: pct,
          message: `Removing background (${pct}%)…`,
        });
      }
    },
  });

  checkAbort(signal);

  return {
    blob: cutoutBlob,
    name: buildOutputName(file.name, 'no-bg', 'png'),
  };
}

export async function runBgRemove(files, options = {}, onProgress, signal) {
  const file = files[0];
  const { blob, name } = await removeBackgroundCutout(file, options, onProgress, signal);

  // Decode dimensions
  const bmp = await createImageBitmap(blob);
  const width = bmp.width;
  const height = bmp.height;
  bmp.close();

  return [
    {
      ok: true,
      sourceName: file.name,
      sourceSize: file.size,
      name,
      blob,
      size: blob.size,
      width,
      height,
      mime: 'image/png',
    },
  ];
}
