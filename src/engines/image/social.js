import { SOCIAL_PRESETS } from '../../config/socialPresets';
import { decodeImage, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, checkAbort, extToMime } from '../../utils/format';

export async function runSocial(files, options = {}, onProgress, signal) {
  const file = files[0];
  const selectedIds = Array.isArray(options.selectedPresets) ? options.selectedPresets : [];
  const presets = SOCIAL_PRESETS.filter((p) => selectedIds.includes(p.id));
  if (!presets.length) {
    throw new Error('Select at least one social media preset to export.');
  }

  const fitMode = options.fitMode || 'crop';
  const bgColor = options.bgColor || '#FFFFFF';
  const fmt = options.format === 'png' ? 'png' : options.format === 'webp' ? 'webp' : 'jpg';
  const quality = (Number(options.quality) || 90) / 100;
  const mime = extToMime(fmt);

  let decoded = null;
  const results = [];

  try {
    decoded = await decodeImage(file);
    checkAbort(signal);

    for (let i = 0; i < presets.length; i++) {
      checkAbort(signal);
      const preset = presets[i];
      onProgress?.({
        percent: Math.round((i / presets.length) * 100),
        message: `Generating ${preset.platform} — ${preset.name} (${i + 1}/${presets.length})…`,
      });

      const canvas = document.createElement('canvas');
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, preset.width, preset.height);

      if (fitMode === 'pad') {
        const scale = Math.min(preset.width / decoded.width, preset.height / decoded.height);
        const dw = decoded.width * scale;
        const dh = decoded.height * scale;
        ctx.drawImage(decoded.source, (preset.width - dw) / 2, (preset.height - dh) / 2, dw, dh);
      } else {
        const srcRatio = decoded.width / decoded.height;
        const dstRatio = preset.width / preset.height;
        let sx = 0;
        let sy = 0;
        let sw = decoded.width;
        let sh = decoded.height;
        if (srcRatio > dstRatio) {
          sw = decoded.height * dstRatio;
          sx = (decoded.width - sw) / 2;
        } else {
          sh = decoded.width / dstRatio;
          sy = (decoded.height - sh) / 2;
        }
        ctx.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, preset.width, preset.height);
      }

      const blob = await canvasToBlob(canvas, mime, quality);
      releaseCanvas(canvas);

      results.push({
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, `${preset.id}-${preset.width}x${preset.height}`, fmt),
        blob,
        size: blob.size,
        width: preset.width,
        height: preset.height,
        mime,
        note: `${preset.platform} · ${preset.name}`,
      });
    }

    onProgress?.({ percent: 100, message: `Exported ${results.length} presets.` });
    return results;
  } finally {
    decoded?.close();
  }
}
