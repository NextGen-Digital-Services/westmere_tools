import { useState, useEffect, useRef } from 'react';
import { ScanFace, UserSquare2, AlertTriangle } from 'lucide-react';
import { PASSPORT_PRESETS, PRINT_SHEETS, mmToPx } from '../../config/passportPresets';
import { detectFaceForAlignment } from '../../engines/image/passport';
import { decodeImage } from '../../utils/image';

export function PassportWorkspace({ file, options, setOptions, onProcess, busy }) {
  const previewRef = useRef(null);
  const [detecting, setDetecting] = useState(false);
  const [detectMsg, setDetectMsg] = useState('');
  const decodedRef = useRef(null);
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  const preset = PASSPORT_PRESETS.find((p) => p.id === options.presetId) || PASSPORT_PRESETS[0];

  useEffect(() => {
    let active = true;
    (async () => {
      const dec = await decodeImage(file);
      if (!active) {
        dec.close();
        return;
      }
      decodedRef.current?.close();
      decodedRef.current = dec;
      drawPreview();
    })();
    return () => {
      active = false;
      decodedRef.current?.close();
      decodedRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const drawPreview = () => {
    const c = previewRef.current;
    const dec = decodedRef.current;
    if (!c || !dec) return;
    const ratio = preset.widthMm / preset.heightMm;
    const h = 400;
    const w = Math.round(h * ratio);
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    ctx.fillStyle = options.bgColor || preset.defaultBg || '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    const zoom = Number(options.zoom) || 1;
    const offX = Number(options.offsetX) || 0;
    const offY = Number(options.offsetY) || 0;
    const baseScale = Math.max(w / dec.width, h / dec.height);
    const drawW = dec.width * baseScale * zoom;
    const drawH = dec.height * baseScale * zoom;
    const dx = (w - drawW) / 2 + offX * w * 0.5;
    const dy = (h - drawH) / 2 + offY * h * 0.5;

    ctx.drawImage(dec.source, dx, dy, drawW, drawH);

    // Subtle biometric positioning guide overlay (not exported)
    ctx.save();
    ctx.strokeStyle = 'rgba(47, 75, 224, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    const headH = h * preset.headHeightRatio;
    const headW = headH * 0.72;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * preset.eyeLineFromTopRatio, headW / 2, headH / 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Eye line
    ctx.beginPath();
    ctx.moveTo(0, h * preset.eyeLineFromTopRatio);
    ctx.lineTo(w, h * preset.eyeLineFromTopRatio);
    ctx.stroke();
    ctx.restore();
  };

  useEffect(() => {
    drawPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.presetId, options.bgColor, options.zoom, options.offsetX, options.offsetY]);

  const handleAutoAlign = async () => {
    setDetecting(true);
    setDetectMsg('');
    try {
      const face = await detectFaceForAlignment(file);
      if (!face) {
        setDetectMsg('No face detected automatically. Adjust zoom and position manually to fit the oval guide.');
        return;
      }
      // Estimate zoom so detected face occupies ~55% of target head height ratio
      const desiredZoom = Math.max(0.8, Math.min(2.6, (preset.headHeightRatio * 0.65) / Math.max(0.15, face.faceH)));
      const offX = Math.max(-1, Math.min(1, (0.5 - face.cx) * 2));
      const offY = Math.max(-1, Math.min(1, (preset.eyeLineFromTopRatio - face.cy) * 1.4));
      update({
        zoom: Number(desiredZoom.toFixed(2)),
        offsetX: Number(offX.toFixed(2)),
        offsetY: Number(offY.toFixed(2)),
      });
      setDetectMsg('Face detected and aligned to the guide. Fine-tune manually if needed.');
    } catch (err) {
      setDetectMsg(`Auto-align unavailable (${err.message}). Use the manual sliders below.`);
    } finally {
      setDetecting(false);
    }
  };

  const outPxW = mmToPx(preset.widthMm, 300);
  const outPxH = mmToPx(preset.heightMm, 300);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <span className="stage-file-meta">
            <strong>{preset.country}</strong> · {outPxW} × {outPxH}px @ 300 DPI
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={detecting}
            onClick={handleAutoAlign}
          >
            <ScanFace size={16} />
            {detecting ? 'Detecting face…' : 'Auto-align (MediaPipe)'}
          </button>
        </div>

        <div className="stage-canvas-area checkerboard" style={{ flexDirection: 'column', gap: 12 }}>
          <canvas
            ref={previewRef}
            style={{ border: '1px solid var(--border-strong)', borderRadius: 6, background: '#FFF' }}
          />
          <span className="control-hint">Blue oval guide is preview-only and will not appear in your download.</span>
          {detectMsg && (
            <div className="alert alert-info" style={{ maxWidth: 460 }}>
              <span>{detectMsg}</span>
            </div>
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="alert alert-warning" style={{ fontSize: 12.5 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>Always check official government requirements (size, head ratio, background, expression) before submitting.</span>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="pp-preset">Country / ID preset</label>
          <select
            id="pp-preset"
            className="select-field"
            value={options.presetId}
            onChange={(e) => {
              const next = PASSPORT_PRESETS.find((p) => p.id === e.target.value);
              update({ presetId: e.target.value, bgColor: next?.defaultBg || '#FFFFFF' });
            }}
          >
            {PASSPORT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
          <span className="control-hint">{preset.note}</span>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="pp-sheet">Output layout</label>
          <select
            id="pp-sheet"
            className="select-field"
            value={options.sheetId}
            onChange={(e) => update({ sheetId: e.target.value })}
          >
            {PRINT_SHEETS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="pp-zoom">
            <span>Zoom</span>
            <span className="control-value">{Number(options.zoom).toFixed(2)}×</span>
          </label>
          <input
            id="pp-zoom"
            type="range"
            className="range-input"
            min={0.6}
            max={3}
            step={0.05}
            value={options.zoom}
            onChange={(e) => update({ zoom: Number(e.target.value) })}
          />
        </div>

        <div className="control-row-2">
          <div className="control-group">
            <label className="control-label" htmlFor="pp-ox">Horizontal</label>
            <input
              id="pp-ox"
              type="range"
              className="range-input"
              min={-1}
              max={1}
              step={0.02}
              value={options.offsetX}
              onChange={(e) => update({ offsetX: Number(e.target.value) })}
            />
          </div>
          <div className="control-group">
            <label className="control-label" htmlFor="pp-oy">Vertical</label>
            <input
              id="pp-oy"
              type="range"
              className="range-input"
              min={-1}
              max={1}
              step={0.02}
              value={options.offsetY}
              onChange={(e) => update({ offsetY: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="control-group">
          <span className="control-label">Background colour</span>
          <div className="color-row">
            <input
              type="color"
              className="color-swatch-input"
              value={options.bgColor}
              onChange={(e) => update({ bgColor: e.target.value })}
            />
            {['#FFFFFF', '#F2F2F2', '#EAEAEA', '#DCEBFF'].map((hex) => (
              <button
                key={hex}
                type="button"
                className={`preset-swatch ${options.bgColor === hex ? 'active' : ''}`}
                style={{ backgroundColor: hex }}
                onClick={() => update({ bgColor: hex })}
              />
            ))}
          </div>
        </div>

        {options.sheetId !== 'single' && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={options.cutGuides !== false}
              onChange={(e) => update({ cutGuides: e.target.checked })}
            />
            <span>Draw dashed cut guides on print sheet</span>
          </label>
        )}

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => onProcess(options)}
        >
          <UserSquare2 size={18} />
          {busy ? 'Generating…' : 'Export Passport Photo'}
        </button>
      </aside>
    </div>
  );
}
