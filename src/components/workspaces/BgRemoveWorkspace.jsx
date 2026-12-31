import { useState, useRef, useEffect } from 'react';
import { Scissors, Eraser, Paintbrush, Undo2, Download, RotateCcw, Image as ImageIcon } from 'lucide-react';
import { removeBackgroundCutout } from '../../engines/image/bgRemove';
import { decodeImage, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, downloadBlob, isAbortError, formatBytes } from '../../utils/format';

/**
 * Background Remover workspace:
 * 1. Calls isolated @imgly/background-removal engine (via services or direct cutout export).
 * 2. Provides live Erase / Restore brushes on an alpha canvas to fix hair and edges.
 * 3. Supports Transparent PNG, solid colour backdrop, or custom background image upload.
 */
export function BgRemoveWorkspace({ file, imageUrl, options, setOptions, onReset }) {
  const [phase, setPhase] = useState('ready'); // ready | processing | edit | error
  const [progress, setProgress] = useState({ percent: 0, message: '', loaded: 0, total: 0 });
  const [error, setError] = useState('');
  const [brushMode, setBrushMode] = useState('erase'); // erase | restore
  const [brushSize, setBrushSize] = useState(28);
  const [bgMode, setBgMode] = useState(options.bgMode || 'transparent'); // transparent | color | image
  const [bgColor, setBgColor] = useState(options.bgColor || '#FFFFFF');
  const [customBgUrl, setCustomBgUrl] = useState(null);
  const [exporting, setExporting] = useState(false);

  const abortRef = useRef(null);
  const origCanvasRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const displayCanvasRef = useRef(null);
  const customBgImgRef = useRef(null);
  const historyRef = useRef([]);
  const drawingRef = useRef(false);
  const lastPtRef = useRef(null);
  const dimsRef = useRef({ w: 0, h: 0 });

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      releaseCanvas(origCanvasRef.current);
      releaseCanvas(maskCanvasRef.current);
      if (customBgUrl) URL.revokeObjectURL(customBgUrl);
    };
  }, [customBgUrl]);

  const redrawDisplay = () => {
    const dCanvas = displayCanvasRef.current;
    const orig = origCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!dCanvas || !orig || !mask) return;
    const ctx = dCanvas.getContext('2d');
    const w = dCanvas.width;
    const h = dCanvas.height;

    ctx.clearRect(0, 0, w, h);

    // Draw background if selected
    if (bgMode === 'color') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
    } else if (bgMode === 'image' && customBgImgRef.current) {
      const bgImg = customBgImgRef.current;
      const srcR = bgImg.width / bgImg.height;
      const dstR = w / h;
      let sx = 0, sy = 0, sw = bgImg.width, sh = bgImg.height;
      if (srcR > dstR) {
        sw = bgImg.height * dstR;
        sx = (bgImg.width - sw) / 2;
      } else {
        sh = bgImg.width / dstR;
        sy = (bgImg.height - sh) / 2;
      }
      ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, w, h);
    }

    // Composite foreground masked by maskCanvas
    const fg = document.createElement('canvas');
    fg.width = orig.width;
    fg.height = orig.height;
    const fCtx = fg.getContext('2d');
    fCtx.drawImage(orig, 0, 0);
    fCtx.globalCompositeOperation = 'destination-in';
    fCtx.drawImage(mask, 0, 0);
    ctx.drawImage(fg, 0, 0, w, h);
    releaseCanvas(fg);
  };

  useEffect(() => {
    if (phase === 'edit') redrawDisplay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgMode, bgColor, customBgUrl, phase]);

  const runRemoval = async () => {
    setError('');
    setPhase('processing');
    setProgress({ percent: 0, message: 'Starting background removal…', loaded: 0, total: 0 });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const [{ blob }, origDecoded] = await Promise.all([
        removeBackgroundCutout(
          file,
          { model: options.model || 'isnet_fp16' },
          (p) => setProgress(p),
          controller.signal
        ),
        decodeImage(file),
      ]);

      const cutoutDecoded = await decodeImage(blob);
      const w = origDecoded.width;
      const h = origDecoded.height;
      dimsRef.current = { w, h };

      const origC = document.createElement('canvas');
      origC.width = w;
      origC.height = h;
      origC.getContext('2d').drawImage(origDecoded.source, 0, 0, w, h);
      origDecoded.close();
      origCanvasRef.current = origC;

      const maskC = document.createElement('canvas');
      maskC.width = w;
      maskC.height = h;
      maskC.getContext('2d').drawImage(cutoutDecoded.source, 0, 0, w, h);
      cutoutDecoded.close();
      maskCanvasRef.current = maskC;

      // Save initial undo state
      const initSnap = maskC.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h);
      historyRef.current = [initSnap];

      setPhase('edit');
      setTimeout(() => {
        const dCanvas = displayCanvasRef.current;
        if (dCanvas) {
          const scale = Math.min(1, 860 / w, 540 / h);
          dCanvas.width = Math.max(1, Math.round(w * scale));
          dCanvas.height = Math.max(1, Math.round(h * scale));
          redrawDisplay();
        }
      }, 20);
    } catch (err) {
      if (isAbortError(err)) {
        setPhase('ready');
        return;
      }
      setError(err?.message || 'Background removal failed. Check your connection for the first-time model download.');
      setPhase('error');
    }
  };

  const getPt = (e) => {
    const dCanvas = displayCanvasRef.current;
    if (!dCanvas) return null;
    const rect = dCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * dimsRef.current.w,
      y: ((e.clientY - rect.top) / rect.height) * dimsRef.current.h,
    };
  };

  const paintMask = (from, to) => {
    const mask = maskCanvasRef.current;
    const dCanvas = displayCanvasRef.current;
    if (!mask || !dCanvas) return;
    const ctx = mask.getContext('2d');
    const scale = dimsRef.current.w / Math.max(1, dCanvas.getBoundingClientRect().width);
    const radius = Math.max(4, brushSize * scale);

    ctx.save();
    ctx.globalCompositeOperation = brushMode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = radius;
    ctx.beginPath();
    if (from) {
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else {
      ctx.arc(to.x, to.y, radius / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    redrawDisplay();
  };

  const undoBrush = () => {
    if (historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    maskCanvasRef.current.getContext('2d').putImageData(prev, 0, 0);
    redrawDisplay();
  };

  const handleCustomBgFile = async (e) => {
    const bgFile = e.target.files?.[0];
    if (!bgFile) return;
    if (customBgUrl) URL.revokeObjectURL(customBgUrl);
    const url = URL.createObjectURL(bgFile);
    const img = new Image();
    img.onload = () => {
      customBgImgRef.current = img;
      setCustomBgUrl(url);
      setBgMode('image');
    };
    img.src = url;
  };

  const handleDownload = async () => {
    const orig = origCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!orig || !mask) return;
    setExporting(true);
    try {
      const out = document.createElement('canvas');
      out.width = orig.width;
      out.height = orig.height;
      const ctx = out.getContext('2d');

      if (bgMode === 'color') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, out.width, out.height);
      } else if (bgMode === 'image' && customBgImgRef.current) {
        const bgImg = customBgImgRef.current;
        const srcR = bgImg.width / bgImg.height;
        const dstR = out.width / out.height;
        let sx = 0, sy = 0, sw = bgImg.width, sh = bgImg.height;
        if (srcR > dstR) {
          sw = bgImg.height * dstR;
          sx = (bgImg.width - sw) / 2;
        } else {
          sh = bgImg.width / dstR;
          sy = (bgImg.height - sh) / 2;
        }
        ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, out.width, out.height);
      }

      const fg = document.createElement('canvas');
      fg.width = orig.width;
      fg.height = orig.height;
      const fCtx = fg.getContext('2d');
      fCtx.drawImage(orig, 0, 0);
      fCtx.globalCompositeOperation = 'destination-in';
      fCtx.drawImage(mask, 0, 0);
      ctx.drawImage(fg, 0, 0);
      releaseCanvas(fg);

      const blob = await canvasToBlob(out, 'image/png', 1);
      releaseCanvas(out);
      downloadBlob(blob, buildOutputName(file.name, 'no-bg', 'png'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <span className="stage-file-meta">
            {phase === 'edit' ? 'Use Erase/Restore brush to refine edges' : file.name}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
            <RotateCcw size={15} /> Start over
          </button>
        </div>

        <div className="stage-canvas-area checkerboard">
          {phase === 'edit' ? (
            <canvas
              ref={displayCanvasRef}
              style={{ maxWidth: '100%', maxHeight: '58vh', cursor: 'crosshair', touchAction: 'none' }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                drawingRef.current = true;
                const pt = getPt(e);
                lastPtRef.current = pt;
                if (pt) paintMask(null, pt);
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return;
                const pt = getPt(e);
                if (pt) {
                  paintMask(lastPtRef.current, pt);
                  lastPtRef.current = pt;
                }
              }}
              onPointerUp={() => {
                if (!drawingRef.current) return;
                drawingRef.current = false;
                lastPtRef.current = null;
                const m = maskCanvasRef.current;
                if (m) {
                  const snap = m.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, m.width, m.height);
                  historyRef.current.push(snap);
                  if (historyRef.current.length > 12) historyRef.current.shift();
                }
              }}
            />
          ) : (
            <img src={imageUrl} alt={file.name} className="stage-img" />
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="alert alert-info" style={{ fontSize: 12.5 }}>
          <span>Runs on-device via <strong>@imgly/background-removal</strong> (AGPL-3.0, isolated in its own engine). First run downloads the model (~40 MB) and caches it.</span>
        </div>

        {phase === 'ready' && (
          <>
            <div className="control-group">
              <label className="control-label" htmlFor="bg-model">Segmentation model</label>
              <select
                id="bg-model"
                className="select-field"
                value={options.model || 'isnet_fp16'}
                onChange={(e) => setOptions((prev) => ({ ...prev, model: e.target.value }))}
              >
                <option value="isnet_fp16">Standard FP16 (~40 MB, balanced)</option>
                <option value="isnet_quint8">Quantized (~20 MB, faster download)</option>
              </select>
            </div>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={runRemoval}>
              <Scissors size={18} /> Remove Background
            </button>
          </>
        )}

        {phase === 'processing' && (
          <div className="progress-box">
            <div className="progress-head">
              <span>{progress.message || 'Processing…'}</span>
              <span>{progress.percent || 0}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.max(4, progress.percent || 0)}%` }} />
            </div>
            {progress.total > 0 && (
              <span className="control-hint">
                {formatBytes(progress.loaded)} / {formatBytes(progress.total)}
              </span>
            )}
            <button type="button" className="btn btn-danger btn-sm" onClick={() => abortRef.current?.abort()}>
              Cancel
            </button>
          </div>
        )}

        {phase === 'error' && (
          <>
            <div className="alert alert-danger">{error}</div>
            <button type="button" className="btn btn-primary btn-block" onClick={runRemoval}>
              Try Again
            </button>
          </>
        )}

        {phase === 'edit' && (
          <>
            <div className="control-group">
              <span className="control-label">Edge brush</span>
              <div className="control-row-2">
                <button
                  type="button"
                  className={`btn btn-sm ${brushMode === 'erase' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setBrushMode('erase')}
                >
                  <Eraser size={15} /> Erase
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${brushMode === 'restore' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setBrushMode('restore')}
                >
                  <Paintbrush size={15} /> Restore
                </button>
              </div>
            </div>

            <div className="control-group">
              <label className="control-label" htmlFor="bg-brush-size">
                <span>Brush size</span>
                <span className="control-value">{brushSize}px</span>
              </label>
              <input
                id="bg-brush-size"
                type="range"
                className="range-input"
                min={6}
                max={90}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
              />
            </div>

            <button type="button" className="btn btn-secondary btn-sm" onClick={undoBrush}>
              <Undo2 size={15} /> Undo stroke
            </button>

            <div className="control-group">
              <span className="control-label">Background</span>
              <div className="segmented">
                <button type="button" className={bgMode === 'transparent' ? 'active' : ''} onClick={() => setBgMode('transparent')}>
                  None
                </button>
                <button type="button" className={bgMode === 'color' ? 'active' : ''} onClick={() => setBgMode('color')}>
                  Colour
                </button>
                <button type="button" className={bgMode === 'image' ? 'active' : ''} onClick={() => setBgMode('image')}>
                  Image
                </button>
              </div>
            </div>

            {bgMode === 'color' && (
              <div className="color-row">
                <input
                  type="color"
                  className="color-swatch-input"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                />
                {['#FFFFFF', '#000000', '#2F4BE0', '#E5E7EB', '#FF6B3D'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`preset-swatch ${bgColor === hex ? 'active' : ''}`}
                    style={{ backgroundColor: hex }}
                    onClick={() => setBgColor(hex)}
                  />
                ))}
              </div>
            )}

            {bgMode === 'image' && (
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <ImageIcon size={15} /> Choose backdrop image
                <input type="file" accept="image/*" className="sr-only" onChange={handleCustomBgFile} />
              </label>
            )}

            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={exporting} onClick={handleDownload}>
              <Download size={18} /> {exporting ? 'Exporting…' : 'Download PNG'}
            </button>
          </>
        )}
      </aside>
    </div>
  );
}
