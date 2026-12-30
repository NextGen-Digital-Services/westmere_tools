import { useState, useRef, useEffect } from 'react';
import { ZoomIn, ZoomOut, Crop } from 'lucide-react';

const RATIOS = [
  { id: 'free', label: 'Free', value: null },
  { id: '1:1', label: '1:1', value: 1 },
  { id: '4:3', label: '4:3', value: 4 / 3 },
  { id: '16:9', label: '16:9', value: 16 / 9 },
  { id: '4:5', label: '4:5', value: 4 / 5 },
  { id: '9:16', label: '9:16', value: 9 / 16 },
];

export function CropWorkspace({ imageUrl, meta, options, setOptions, onProcess, busy }) {
  const wrapRef = useRef(null);
  const [rect, setRect] = useState({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  const [zoom, setZoom] = useState(1);
  const dragRef = useRef(null);

  useEffect(() => {
    setOptions((prev) => ({ ...prev, cropRect: rect }));
  }, [rect, setOptions]);

  const applyRatio = (ratioObj) => {
    setOptions((prev) => ({ ...prev, ratio: ratioObj.id }));
    if (!ratioObj.value || !meta?.width || !meta?.height) return;
    const imgRatio = meta.width / meta.height;
    let w = 0.8;
    let h = (w * imgRatio) / ratioObj.value;
    if (h > 0.85) {
      h = 0.85;
      w = (h * ratioObj.value) / imgRatio;
    }
    setRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };

  const activeRatio = RATIOS.find((r) => r.id === options.ratio)?.value || null;
  const imgRatio = meta?.width && meta?.height ? meta.width / meta.height : 1;

  const startDrag = (mode, e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const bounds = wrapRef.current?.getBoundingClientRect();
    if (!bounds) return;
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...rect },
      boxW: bounds.width,
      boxH: bounds.height,
    };
  };

  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / d.boxW;
    const dy = (e.clientY - d.startY) / d.boxH;
    let { x, y, w, h } = d.startRect;
    const minSize = 0.08;

    if (d.mode === 'move') {
      x = Math.max(0, Math.min(1 - w, x + dx));
      y = Math.max(0, Math.min(1 - h, y + dy));
      setRect({ x, y, w, h });
      return;
    }

    if (d.mode.includes('e')) {
      w = Math.max(minSize, Math.min(1 - x, w + dx));
    }
    if (d.mode.includes('s')) {
      h = Math.max(minSize, Math.min(1 - y, h + dy));
    }
    if (d.mode.includes('w')) {
      const nextX = Math.max(0, Math.min(x + w - minSize, x + dx));
      w = w + (x - nextX);
      x = nextX;
    }
    if (d.mode.includes('n')) {
      const nextY = Math.max(0, Math.min(y + h - minSize, y + dy));
      h = h + (y - nextY);
      y = nextY;
    }

    if (activeRatio) {
      const targetH = (w * imgRatio) / activeRatio;
      if (y + targetH <= 1 && targetH >= minSize) {
        h = targetH;
      } else {
        h = Math.min(h, 1 - y);
        w = (h * activeRatio) / imgRatio;
      }
    }

    setRect({ x, y, w, h });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const cropPxW = meta?.width ? Math.round(rect.w * meta.width) : 0;
  const cropPxH = meta?.height ? Math.round(rect.h * meta.height) : 0;

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <div className="stage-file-meta">
            <span>Selection: <strong>{cropPxW} × {cropPxH}px</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 38, height: 38 }}
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
              aria-label="Zoom out"
            >
              <ZoomOut size={16} />
            </button>
            <span style={{ fontSize: 12, minWidth: 42, textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 38, height: 38 }}
              onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.2).toFixed(1)))}
              aria-label="Zoom in"
            >
              <ZoomIn size={16} />
            </button>
          </div>
        </div>

        <div className="stage-canvas-area checkerboard" onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
          <div
            ref={wrapRef}
            className="crop-box-overlay"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            <img
              src={imageUrl}
              alt="Crop source"
              draggable={false}
              style={{ display: 'block', maxHeight: '54vh', maxWidth: '100%' }}
            />
            <div
              className="crop-selection"
              style={{
                left: `${rect.x * 100}%`,
                top: `${rect.y * 100}%`,
                width: `${rect.w * 100}%`,
                height: `${rect.h * 100}%`,
              }}
              onPointerDown={(e) => startDrag('move', e)}
            >
              {/* Rule of thirds guides */}
              <span className="crop-grid-line" style={{ left: '33.33%', top: 0, bottom: 0, width: 1 }} />
              <span className="crop-grid-line" style={{ left: '66.66%', top: 0, bottom: 0, width: 1 }} />
              <span className="crop-grid-line" style={{ top: '33.33%', left: 0, right: 0, height: 1 }} />
              <span className="crop-grid-line" style={{ top: '66.66%', left: 0, right: 0, height: 1 }} />

              {['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'].map((dir) => (
                <div
                  key={dir}
                  className={`crop-handle ${dir}`}
                  onPointerDown={(e) => startDrag(dir, e)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <span className="control-label">Aspect ratio</span>
          <div className="control-row-3">
            {RATIOS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`btn btn-sm ${options.ratio === r.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => applyRatio(r)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="crop-fmt">Output format</label>
          <select
            id="crop-fmt"
            className="select-field"
            value={options.format}
            onChange={(e) => setOptions((prev) => ({ ...prev, format: e.target.value }))}
          >
            <option value="auto">Keep original</option>
            <option value="jpg">JPG</option>
            <option value="png">PNG</option>
            <option value="webp">WebP</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setRect({ x: 0, y: 0, w: 1, h: 1 })}
        >
          Reset crop frame
        </button>

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => onProcess({ ...options, cropRect: rect })}
        >
          <Crop size={18} />
          {busy ? 'Cropping…' : 'Crop Image'}
        </button>
      </aside>
    </div>
  );
}
