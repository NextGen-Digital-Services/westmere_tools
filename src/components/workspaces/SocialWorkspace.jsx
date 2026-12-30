import { Share2 } from 'lucide-react';
import { SOCIAL_PRESETS, SOCIAL_PLATFORMS } from '../../config/socialPresets';

export function SocialWorkspace({ imageUrl, options, setOptions, onProcess, busy }) {
  const selected = Array.isArray(options.selectedPresets) ? options.selectedPresets : [];
  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  const togglePreset = (id) => {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    update({ selectedPresets: next });
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <span className="stage-file-meta">
            <strong>{selected.length}</strong> size{selected.length === 1 ? '' : 's'} selected
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => update({ selectedPresets: SOCIAL_PRESETS.map((p) => p.id) })}
            >
              Select all
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => update({ selectedPresets: [] })}
            >
              Clear
            </button>
          </div>
        </div>

        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {SOCIAL_PLATFORMS.map((platform) => {
            const list = SOCIAL_PRESETS.filter((p) => p.platform === platform);
            return (
              <div key={platform}>
                <h3 style={{ fontSize: 14, marginBottom: 10 }}>{platform}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                  {list.map((p) => {
                    const active = selected.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePreset(p.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '10px 12px',
                          minHeight: 48,
                          borderRadius: 10,
                          border: `1.5px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
                          background: active ? 'var(--primary-soft)' : 'var(--bg)',
                          textAlign: 'left',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{p.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {p.width}×{p.height} ({p.ratio})
                          </div>
                        </div>
                        <input type="checkbox" readOnly checked={active} style={{ accentColor: 'var(--primary)', width: 17, height: 17 }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <aside className="controls-panel">
        <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }} className="checkerboard">
          <img src={imageUrl} alt="Source preview" style={{ width: '100%', maxHeight: 160, objectFit: 'contain' }} />
        </div>

        <div className="control-group">
          <span className="control-label">Fit mode</span>
          <div className="segmented">
            <button
              type="button"
              className={options.fitMode === 'crop' ? 'active' : ''}
              onClick={() => update({ fitMode: 'crop' })}
            >
              Crop (fill)
            </button>
            <button
              type="button"
              className={options.fitMode === 'pad' ? 'active' : ''}
              onClick={() => update({ fitMode: 'pad' })}
            >
              Pad (fit)
            </button>
          </div>
        </div>

        {options.fitMode === 'pad' && (
          <div className="control-group">
            <span className="control-label">Pad background colour</span>
            <div className="color-row">
              <input
                type="color"
                className="color-swatch-input"
                value={options.bgColor || '#FFFFFF'}
                onChange={(e) => update({ bgColor: e.target.value })}
              />
              {['#FFFFFF', '#000000', '#FAF9F6', '#2F4BE0'].map((hex) => (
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
        )}

        <div className="control-group">
          <label className="control-label" htmlFor="soc-fmt">Format</label>
          <select
            id="soc-fmt"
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
          disabled={busy || selected.length === 0}
          onClick={() => onProcess(options)}
        >
          <Share2 size={18} />
          {busy ? 'Exporting…' : `Export ${selected.length} Preset${selected.length === 1 ? '' : 's'}`}
        </button>
      </aside>
    </div>
  );
}
