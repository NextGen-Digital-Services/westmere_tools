import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { decodeImage } from '../../utils/image';
import { runEnhancePreview } from '../../engines/image/enhance';

export function EnhanceWorkspace({ file, options, setOptions, onProcess, busy }) {
  const previewCanvasRef = useRef(null);
  const baseDataRef = useRef(null);
  const [previewReady, setPreviewReady] = useState(false);
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPreviewReady(false);
      const decoded = await decodeImage(file);
      if (cancelled) {
        decoded.close();
        return;
      }
      const maxDim = 680;
      const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
      const w = Math.max(1, Math.round(decoded.width * scale));
      const h = Math.max(1, Math.round(decoded.height * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(decoded.source, 0, 0, w, h);
      decoded.close();
      baseDataRef.current = ctx.getImageData(0, 0, w, h);
      const d = previewCanvasRef.current;
      if (d) {
        d.width = w;
        d.height = h;
      }
      setPreviewReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    if (!previewReady || !baseDataRef.current) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const enhanced = await runEnhancePreview(baseDataRef.current, options);
        if (cancelled) return;
        const c = previewCanvasRef.current;
        if (c) {
          c.getContext('2d').putImageData(enhanced, 0, 0);
        }
      } catch {}
    }, 90);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    previewReady,
    options.autoLevels,
    options.denoise,
    options.sharpen,
    options.brightness,
    options.contrast,
    options.saturation,
  ]);

  const sliders = [
    { key: 'denoise', label: 'Denoise', min: 0, max: 100 },
    { key: 'sharpen', label: 'Sharpen', min: 0, max: 100 },
    { key: 'brightness', label: 'Brightness', min: -50, max: 50 },
    { key: 'contrast', label: 'Contrast', min: -50, max: 50 },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  ];

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <span className="stage-file-meta">Live preview (full resolution applied on export)</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              update({ autoLevels: false, denoise: 0, sharpen: 0, brightness: 0, contrast: 0, saturation: 0 })
            }
          >
            Reset sliders
          </button>
        </div>
        <div className="stage-canvas-area checkerboard">
          <canvas ref={previewCanvasRef} className="stage-img" />
        </div>
      </div>

      <aside className="controls-panel">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={Boolean(options.autoLevels)}
            onChange={(e) => update({ autoLevels: e.target.checked })}
          />
          <span>Auto levels (stretch tones)</span>
        </label>

        {sliders.map((s) => (
          <div key={s.key} className="control-group">
            <label className="control-label" htmlFor={`enh-${s.key}`}>
              <span>{s.label}</span>
              <span className="control-value">{options[s.key]}</span>
            </label>
            <input
              id={`enh-${s.key}`}
              type="range"
              className="range-input"
              min={s.min}
              max={s.max}
              value={options[s.key]}
              onChange={(e) => update({ [s.key]: Number(e.target.value) })}
            />
          </div>
        ))}

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={Boolean(options.aiUpscale)}
            onChange={(e) => update({ aiUpscale: e.target.checked })}
          />
          <span>Optional AI 2× upscale pass (ESRGAN)</span>
        </label>

        <div className="control-group">
          <label className="control-label" htmlFor="enh-fmt">Output format</label>
          <select
            id="enh-fmt"
            className="select-field"
            value={options.format}
            onChange={(e) => update({ format: e.target.value })}
          >
            <option value="jpg">JPG</option>
            <option value="png">PNG</option>
            <option value="webp">WebP</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => onProcess(options)}
        >
          <Sparkles size={18} />
          {busy ? 'Enhancing…' : 'Enhance & Export'}
        </button>
      </aside>
    </div>
  );
}
