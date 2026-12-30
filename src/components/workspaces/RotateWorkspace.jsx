import { RotateCcw, RotateCw, FlipHorizontal2, FlipVertical2 } from 'lucide-react';

export function RotateWorkspace({ imageUrl, options, setOptions, onProcess, busy }) {
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));
  const angle = Number(options.angle) || 0;
  const flipH = Boolean(options.flipH);
  const flipV = Boolean(options.flipV);

  const transform = `rotate(${angle}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`;

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <div className="stage-file-meta">
            <span>Angle: <strong>{angle}°</strong></span>
            <span>Flip: <strong>{flipH || flipV ? `${flipH ? 'H' : ''}${flipV ? 'V' : ''}` : 'None'}</strong></span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => update({ angle: 0, flipH: false, flipV: false })}
          >
            Reset
          </button>
        </div>

        <div className="stage-canvas-area checkerboard" style={{ overflow: 'hidden' }}>
          <img
            src={imageUrl}
            alt="Rotation preview"
            className="stage-img"
            style={{
              transform,
              transition: 'transform 120ms ease',
              maxHeight: '50vh',
              maxWidth: '75%',
            }}
          />
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <span className="control-label">Quick rotate</span>
          <div className="control-row-3">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => update({ angle: ((angle - 90) % 360) })}>
              <RotateCcw size={15} /> -90°
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => update({ angle: ((angle + 90) % 360) })}>
              <RotateCw size={15} /> +90°
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => update({ angle: ((angle + 180) % 360) })}>
              180°
            </button>
          </div>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="rot-angle">
            <span>Free angle</span>
            <span className="control-value">{angle}°</span>
          </label>
          <input
            id="rot-angle"
            type="range"
            className="range-input"
            min={-180}
            max={180}
            step={0.5}
            value={angle}
            onChange={(e) => update({ angle: Number(e.target.value) })}
          />
        </div>

        <div className="control-group">
          <span className="control-label">Flip</span>
          <div className="control-row-2">
            <button
              type="button"
              className={`btn btn-sm ${flipH ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => update({ flipH: !flipH })}
            >
              <FlipHorizontal2 size={16} /> Horizontal
            </button>
            <button
              type="button"
              className={`btn btn-sm ${flipV ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => update({ flipV: !flipV })}
            >
              <FlipVertical2 size={16} /> Vertical
            </button>
          </div>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="rot-fmt">Output format</label>
          <select
            id="rot-fmt"
            className="select-field"
            value={options.format}
            onChange={(e) => update({ format: e.target.value })}
          >
            <option value="auto">Keep original</option>
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
            <option value="webp">WebP</option>
          </select>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={options.transparent !== false}
            onChange={(e) => update({ transparent: e.target.checked })}
          />
          <span>Transparent corners (PNG/WebP)</span>
        </label>

        {(!options.transparent || options.format === 'jpg') && (
          <div className="control-group">
            <span className="control-label">Corner fill colour</span>
            <input
              type="color"
              className="color-swatch-input"
              value={options.bgColor || '#FFFFFF'}
              onChange={(e) => update({ bgColor: e.target.value })}
            />
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => onProcess(options)}
        >
          <RotateCw size={18} />
          {busy ? 'Processing…' : 'Apply Rotation'}
        </button>
      </aside>
    </div>
  );
}
