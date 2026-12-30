import { useState, useRef } from 'react';
import { Undo2, Redo2, Trash2, Eraser, Wand2, ShieldAlert } from 'lucide-react';
import { BrushCanvas } from '../BrushCanvas';

/**
 * Shared brush-masked inpainting workspace used by:
 * - AI Object Remover (LaMa ONNX + local patch fallback)
 * - Photo Restoration (scratch brush + denoise + fade + colour cast + optional upscale)
 * - Image Watermark Remover (requires permission confirmation checkbox)
 */
export function BrushInpaintWorkspace({
  tool,
  imageUrl,
  meta,
  options,
  setOptions,
  onProcess,
  busy,
}) {
  const brushRef = useRef(null);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [brushMode, setBrushMode] = useState('paint');
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  const isRestore = tool.id === 'photo-restoration';
  const isWatermark = tool.id === 'watermark-remover';
  const canRun = !busy && (!isWatermark || Boolean(options.permissionConfirmed));

  const handleRun = () => {
    const maskData = brushRef.current?.getMaskData() || null;
    onProcess({ ...options, maskData });
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm ${brushMode === 'paint' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setBrushMode('paint')}
            >
              Brush
            </button>
            <button
              type="button"
              className={`btn btn-sm ${brushMode === 'erase' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setBrushMode('erase')}
            >
              Erase mask
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 38, height: 38 }}
              disabled={!historyState.canUndo}
              onClick={() => brushRef.current?.undo()}
              aria-label="Undo"
              title="Undo"
            >
              <Undo2 size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 38, height: 38 }}
              disabled={!historyState.canRedo}
              onClick={() => brushRef.current?.redo()}
              aria-label="Redo"
              title="Redo"
            >
              <Redo2 size={16} />
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 38, height: 38 }}
              onClick={() => brushRef.current?.clear()}
              aria-label="Clear mask"
              title="Clear mask"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        <div className="stage-canvas-area checkerboard">
          {meta?.width && meta?.height ? (
            <BrushCanvas
              ref={brushRef}
              imageUrl={imageUrl}
              naturalWidth={meta.width}
              naturalHeight={meta.height}
              brushSize={Number(options.brushSize) || 28}
              mode={brushMode}
              onHistoryChange={setHistoryState}
            />
          ) : (
            <img src={imageUrl} alt="Preview" className="stage-img" />
          )}
        </div>
      </div>

      <aside className="controls-panel">
        {isRestore && (
          <div className="alert alert-info" style={{ fontSize: 12.5 }}>
            <span>
              Honest scope: repairs brushed scratches, noise, and fade. Does <strong>not</strong> perform AI face reconstruction or colourisation.
            </span>
          </div>
        )}

        {isWatermark && (
          <div className="alert alert-warning" style={{ fontSize: 12.5 }}>
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Only for small, simple marks on images you own. Automatic removal of stock-site watermarks is not provided.
            </span>
          </div>
        )}

        <div className="control-group">
          <label className="control-label" htmlFor="brush-sz">
            <span>Brush size</span>
            <span className="control-value">{options.brushSize}px</span>
          </label>
          <input
            id="brush-sz"
            type="range"
            className="range-input"
            min={6}
            max={100}
            value={options.brushSize || 28}
            onChange={(e) => update({ brushSize: Number(e.target.value) })}
          />
        </div>

        {!isRestore && (
          <div className="control-group">
            <label className="control-label" htmlFor="inpaint-engine">Inpainting engine</label>
            <select
              id="inpaint-engine"
              className="select-field"
              value={options.engineMode || 'lama'}
              onChange={(e) => update({ engineMode: e.target.value })}
            >
              <option value="lama">LaMa ONNX Model (~200 MB first download)</option>
              <option value="patch">Fast Local Patch (instant, offline)</option>
            </select>
            <span className="control-hint">
              LaMa gives best results on textured backgrounds and caches locally after first download.
            </span>
          </div>
        )}

        {isRestore && (
          <>
            <div className="control-group">
              <label className="control-label" htmlFor="res-denoise">
                <span>Denoise</span>
                <span className="control-value">{options.denoise}</span>
              </label>
              <input
                id="res-denoise"
                type="range"
                className="range-input"
                min={0}
                max={100}
                value={options.denoise}
                onChange={(e) => update({ denoise: Number(e.target.value) })}
              />
            </div>

            <div className="control-group">
              <label className="control-label" htmlFor="res-sharpen">
                <span>Sharpen</span>
                <span className="control-value">{options.sharpen}</span>
              </label>
              <input
                id="res-sharpen"
                type="range"
                className="range-input"
                min={0}
                max={100}
                value={options.sharpen}
                onChange={(e) => update({ sharpen: Number(e.target.value) })}
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(options.fadeCorrection)}
                onChange={(e) => update({ fadeCorrection: e.target.checked })}
              />
              <span>Fade correction (restore contrast)</span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(options.castCorrection)}
                onChange={(e) => update({ castCorrection: e.target.checked })}
              />
              <span>Colour cast removal (neutralize yellow/blue tint)</span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(options.aiUpscale)}
                onChange={(e) => update({ aiUpscale: e.target.checked })}
              />
              <span>Optional AI 2× upscale pass</span>
            </label>
          </>
        )}

        {isWatermark && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(options.permissionConfirmed)}
              onChange={(e) => update({ permissionConfirmed: e.target.checked })}
            />
            <span>I own this image or have permission to edit it.</span>
          </label>
        )}

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={!canRun}
          onClick={handleRun}
        >
          {isRestore ? <Wand2 size={18} /> : <Eraser size={18} />}
          {busy
            ? 'Processing…'
            : isRestore
            ? 'Restore Photo'
            : isWatermark
            ? 'Remove Mark'
            : 'Remove Object'}
        </button>
      </aside>
    </div>
  );
}
