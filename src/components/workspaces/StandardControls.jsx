import { checkCanvasSize } from '../../utils/image';

const COLOR_SWATCHES = ['#FFFFFF', '#000000', '#F3F4F6', '#2F4BE0', '#FF6B3D'];

export function StandardControls({ tool, options, setOptions, primaryMeta }) {
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  const formatField = (formats = ['auto', 'jpg', 'png', 'webp', 'avif'], label = 'Output format') => (
    <div className="control-group">
      <label className="control-label" htmlFor="opt-format">{label}</label>
      <select
        id="opt-format"
        className="select-field"
        value={options.format}
        onChange={(e) => update({ format: e.target.value })}
      >
        {formats.map((f) => (
          <option key={f} value={f}>
            {f === 'auto' ? 'Keep original' : f.toUpperCase()}
          </option>
        ))}
      </select>
    </div>
  );

  const bgColorField = (label = 'Background colour (for transparency)') => (
    <div className="control-group">
      <span className="control-label">{label}</span>
      <div className="color-row">
        <input
          type="color"
          className="color-swatch-input"
          value={options.bgColor || '#FFFFFF'}
          onChange={(e) => update({ bgColor: e.target.value })}
          aria-label={label}
        />
        {COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            className={`preset-swatch ${(options.bgColor || '#FFFFFF').toUpperCase() === hex ? 'active' : ''}`}
            style={{ backgroundColor: hex }}
            aria-label={`Select ${hex}`}
            onClick={() => update({ bgColor: hex })}
          />
        ))}
      </div>
    </div>
  );

  // 1. AI Image Upscaler
  if (tool.id === 'ai-image-upscaler') {
    const scale = Number(options.scale) === 4 ? 4 : 2;
    const outW = primaryMeta?.width ? primaryMeta.width * scale : null;
    const outH = primaryMeta?.height ? primaryMeta.height * scale : null;
    const limit = outW && outH ? checkCanvasSize(outW, outH) : { ok: true };

    return (
      <>
        <div className="control-group">
          <span className="control-label">Upscale factor</span>
          <div className="segmented">
            {[2, 4].map((s) => (
              <button
                key={s}
                type="button"
                className={scale === s ? 'active' : ''}
                onClick={() => update({ scale: s })}
              >
                {s}×
              </button>
            ))}
          </div>
          {outW && outH && (
            <span className="control-hint">
              Output size: <strong>{outW} × {outH}px</strong>
            </span>
          )}
          {!limit.ok && (
            <div className="alert alert-warning" style={{ marginTop: 6 }}>
              <span>{limit.reason}</span>
            </div>
          )}
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="opt-tile">
            <span>Tile size</span>
            <span className="control-value">{options.tileSize}px</span>
          </label>
          <select
            id="opt-tile"
            className="select-field"
            value={options.tileSize}
            onChange={(e) => update({ tileSize: Number(e.target.value) })}
          >
            <option value={64}>64px (Lowest memory)</option>
            <option value={128}>128px (Balanced)</option>
            <option value={256}>256px (Faster on desktop GPU)</option>
          </select>
        </div>

        {formatField(['png', 'jpg', 'webp'])}
      </>
    );
  }

  // 2. Image Compressor
  if (tool.id === 'image-compressor') {
    const showQuality = options.format !== 'png';
    return (
      <>
        {formatField(['auto', 'jpg', 'png', 'webp', 'avif'])}
        {showQuality && (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-quality">
              <span>Quality</span>
              <span className="control-value">{options.quality}%</span>
            </label>
            <input
              id="opt-quality"
              type="range"
              className="range-input"
              min={10}
              max={100}
              value={options.quality}
              onChange={(e) => update({ quality: Number(e.target.value) })}
            />
          </div>
        )}
        <div className="control-group">
          <label className="control-label" htmlFor="opt-target-kb">Target size (KB, optional)</label>
          <input
            id="opt-target-kb"
            type="number"
            min={5}
            max={50000}
            placeholder="e.g. 200"
            className="input-field"
            value={options.targetKb}
            onChange={(e) => update({ targetKb: e.target.value })}
          />
          <span className="control-hint">
            Leave blank to use the quality slider. Works on JPG, WebP, and AVIF.
          </span>
        </div>
        {options.format === 'jpg' && bgColorField()}
      </>
    );
  }

  // 3. Image Resizer & Bulk Image Resizer
  if (tool.id === 'image-resizer' || tool.id === 'bulk-image-resizer') {
    const ratio = primaryMeta?.width && primaryMeta?.height ? primaryMeta.width / primaryMeta.height : null;

    const handleW = (val) => {
      const w = val === '' ? '' : Number(val);
      if (options.lockRatio && ratio && w > 0 && options.fit === 'fit') {
        update({ width: w, height: Math.max(1, Math.round(w / ratio)) });
      } else {
        update({ width: w });
      }
    };

    const handleH = (val) => {
      const h = val === '' ? '' : Number(val);
      if (options.lockRatio && ratio && h > 0 && options.fit === 'fit') {
        update({ height: h, width: Math.max(1, Math.round(h * ratio)) });
      } else {
        update({ height: h });
      }
    };

    return (
      <>
        <div className="control-group">
          <span className="control-label">Resize by</span>
          <div className="segmented">
            <button
              type="button"
              className={options.mode === 'dimensions' ? 'active' : ''}
              onClick={() => update({ mode: 'dimensions' })}
            >
              Pixels
            </button>
            <button
              type="button"
              className={options.mode === 'percent' ? 'active' : ''}
              onClick={() => update({ mode: 'percent' })}
            >
              Percentage
            </button>
          </div>
        </div>

        {options.mode === 'percent' ? (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-pct">
              <span>Scale</span>
              <span className="control-value">{options.percent}%</span>
            </label>
            <input
              id="opt-pct"
              type="range"
              className="range-input"
              min={5}
              max={400}
              value={options.percent}
              onChange={(e) => update({ percent: Number(e.target.value) })}
            />
          </div>
        ) : (
          <>
            <div className="control-row-2">
              <div className="control-group">
                <label className="control-label" htmlFor="opt-w">Width (px)</label>
                <input
                  id="opt-w"
                  type="number"
                  min={1}
                  max={16384}
                  placeholder={primaryMeta?.width ? String(primaryMeta.width) : '1200'}
                  className="input-field"
                  value={options.width}
                  onChange={(e) => handleW(e.target.value)}
                />
              </div>
              <div className="control-group">
                <label className="control-label" htmlFor="opt-h">Height (px)</label>
                <input
                  id="opt-h"
                  type="number"
                  min={1}
                  max={16384}
                  placeholder={primaryMeta?.height ? String(primaryMeta.height) : '800'}
                  className="input-field"
                  value={options.height}
                  onChange={(e) => handleH(e.target.value)}
                />
              </div>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={options.lockRatio !== false}
                onChange={(e) => update({ lockRatio: e.target.checked })}
              />
              <span>Lock aspect ratio</span>
            </label>

            <div className="control-group">
              <span className="control-label">Fit mode</span>
              <div className="segmented">
                {['fit', 'fill', 'stretch'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={options.fit === m ? 'active' : ''}
                    onClick={() => update({ fit: m })}
                  >
                    {m[0].toUpperCase() + m.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {formatField(['auto', 'jpg', 'png', 'webp', 'avif'])}
        {options.format !== 'png' && (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-rq">
              <span>Quality</span>
              <span className="control-value">{options.quality}%</span>
            </label>
            <input
              id="opt-rq"
              type="range"
              className="range-input"
              min={20}
              max={100}
              value={options.quality}
              onChange={(e) => update({ quality: Number(e.target.value) })}
            />
          </div>
        )}
      </>
    );
  }

  // 4. Image Converter, WebP to PNG, PNG to JPG
  if (tool.id === 'image-converter' || tool.id === 'webp-to-png' || tool.id === 'png-to-jpg') {
    const fixedPng = tool.id === 'webp-to-png';
    const fixedJpg = tool.id === 'png-to-jpg';
    return (
      <>
        {!fixedPng && !fixedJpg && formatField(['jpg', 'png', 'webp', 'avif'], 'Convert to')}
        {options.format !== 'png' && (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-cq">
              <span>Quality</span>
              <span className="control-value">{options.quality}%</span>
            </label>
            <input
              id="opt-cq"
              type="range"
              className="range-input"
              min={15}
              max={100}
              value={options.quality}
              onChange={(e) => update({ quality: Number(e.target.value) })}
            />
          </div>
        )}
        {(options.format === 'jpg' || fixedJpg) && bgColorField()}
      </>
    );
  }

  // 9. HEIC to JPG
  if (tool.id === 'heic-to-jpg') {
    return (
      <>
        {formatField(['jpg', 'png', 'webp'])}
        {options.format !== 'png' && (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-hq">
              <span>Quality</span>
              <span className="control-value">{options.quality}%</span>
            </label>
            <input
              id="opt-hq"
              type="range"
              className="range-input"
              min={20}
              max={100}
              value={options.quality}
              onChange={(e) => update({ quality: Number(e.target.value) })}
            />
          </div>
        )}
      </>
    );
  }

  // 13. SVG to PNG
  if (tool.id === 'svg-to-png') {
    return (
      <>
        <div className="control-group">
          <span className="control-label">Sizing mode</span>
          <div className="segmented">
            <button
              type="button"
              className={options.mode === 'scale' ? 'active' : ''}
              onClick={() => update({ mode: 'scale' })}
            >
              Scale
            </button>
            <button
              type="button"
              className={options.mode === 'width' ? 'active' : ''}
              onClick={() => update({ mode: 'width' })}
            >
              Custom width
            </button>
          </div>
        </div>
        {options.mode === 'scale' ? (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-scale">
              <span>Scale</span>
              <span className="control-value">{options.scale}×</span>
            </label>
            <input
              id="opt-scale"
              type="range"
              className="range-input"
              min={1}
              max={8}
              step={0.5}
              value={options.scale}
              onChange={(e) => update({ scale: Number(e.target.value) })}
            />
          </div>
        ) : (
          <div className="control-group">
            <label className="control-label" htmlFor="opt-sw">Width (px)</label>
            <input
              id="opt-sw"
              type="number"
              min={16}
              max={8192}
              className="input-field"
              value={options.width}
              onChange={(e) => update({ width: Number(e.target.value) })}
            />
          </div>
        )}
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={options.transparent !== false}
            onChange={(e) => update({ transparent: e.target.checked })}
          />
          <span>Keep transparent background</span>
        </label>
        {!options.transparent && bgColorField('Background colour')}
        <div className="alert alert-info">
          <span>SVGs are sanitized with DOMPurify and external scripts or URLs are blocked.</span>
        </div>
      </>
    );
  }

  // 14. PNG to SVG
  if (tool.id === 'png-to-svg') {
    return (
      <>
        <div className="alert alert-warning">
          <span>Best suited for logos, icons, and flat illustrations — not detailed photographs.</span>
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="opt-colors">
            <span>Colour count</span>
            <span className="control-value">{options.colors}</span>
          </label>
          <input
            id="opt-colors"
            type="range"
            className="range-input"
            min={2}
            max={32}
            value={options.colors}
            onChange={(e) => update({ colors: Number(e.target.value) })}
          />
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="opt-detail">
            <span>Detail (lower = sharper)</span>
            <span className="control-value">{options.detail}</span>
          </label>
          <input
            id="opt-detail"
            type="range"
            className="range-input"
            min={0.5}
            max={4}
            step={0.5}
            value={options.detail}
            onChange={(e) => update({ detail: Number(e.target.value) })}
          />
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="opt-smooth">
            <span>Smoothing</span>
            <span className="control-value">{options.smoothing}</span>
          </label>
          <input
            id="opt-smooth"
            type="range"
            className="range-input"
            min={0}
            max={4}
            step={1}
            value={options.smoothing}
            onChange={(e) => update({ smoothing: Number(e.target.value) })}
          />
        </div>
      </>
    );
  }

  return null;
}
