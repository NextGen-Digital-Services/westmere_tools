import { ArrowUp, ArrowDown, Trash2, FileText, Plus } from 'lucide-react';
import { formatBytes } from '../../utils/format';

export function PdfWorkspace({
  files,
  thumbUrls,
  onReorder,
  onRemove,
  onAddMore,
  options,
  setOptions,
  onProcess,
  busy,
}) {
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <span className="stage-file-meta">
            <strong>{files.length}</strong> page{files.length === 1 ? '' : 's'} in order
          </span>
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            <Plus size={15} /> Add images
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files?.length) onAddMore(Array.from(e.target.files));
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="batch-list">
          {files.map((file, idx) => (
            <div key={`${file.name}-${idx}`} className="batch-item">
              <span className="badge" style={{ minWidth: 28, justifyContent: 'center' }}>{idx + 1}</span>
              {thumbUrls[idx] && <img src={thumbUrls[idx]} alt={file.name} className="batch-thumb" />}
              <div className="batch-meta">
                <div className="batch-name">{file.name}</div>
                <div className="batch-sub">{formatBytes(file.size)}</div>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 36, height: 36 }}
                  disabled={idx === 0}
                  onClick={() => onReorder(idx, idx - 1)}
                  aria-label="Move page up"
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 36, height: 36 }}
                  disabled={idx === files.length - 1}
                  onClick={() => onReorder(idx, idx + 1)}
                  aria-label="Move page down"
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 36, height: 36 }}
                  onClick={() => onRemove(idx)}
                  aria-label="Remove page"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <label className="control-label" htmlFor="pdf-size">Page size</label>
          <select
            id="pdf-size"
            className="select-field"
            value={options.pageSize}
            onChange={(e) => update({ pageSize: e.target.value })}
          >
            <option value="a4">A4 (210 × 297 mm)</option>
            <option value="letter">US Letter (8.5 × 11 in)</option>
            <option value="fit">Fit to image size</option>
          </select>
        </div>

        {options.pageSize !== 'fit' && (
          <div className="control-group">
            <label className="control-label" htmlFor="pdf-orient">Orientation</label>
            <select
              id="pdf-orient"
              className="select-field"
              value={options.orientation}
              onChange={(e) => update({ orientation: e.target.value })}
            >
              <option value="auto">Auto (match image)</option>
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>
        )}

        <div className="control-group">
          <label className="control-label" htmlFor="pdf-margin">
            <span>Margin</span>
            <span className="control-value">{options.margin} pt</span>
          </label>
          <input
            id="pdf-margin"
            type="range"
            className="range-input"
            min={0}
            max={72}
            step={4}
            value={options.margin}
            onChange={(e) => update({ margin: Number(e.target.value) })}
          />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy || !files.length}
          onClick={() => onProcess(options)}
        >
          <FileText size={18} />
          {busy ? 'Building PDF…' : 'Create PDF'}
        </button>
      </aside>
    </div>
  );
}
