import { Copy, Check, Trash2, Download, ArrowLeftRight } from 'lucide-react';
import { useState } from 'react';

/**
 * Reusable Text in/out Template (for Developer, Text, and SEO tools).
 */
export function TextToolTemplate({
  inputLabel = 'Input',
  outputLabel = 'Output',
  inputValue,
  onInputChange,
  outputValue,
  placeholder = 'Paste or type text here…',
  controls,
  error,
  stats,
  onSwap,
  onDownload,
  dir = 'auto',
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!outputValue) return;
    try {
      await navigator.clipboard.writeText(outputValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {controls && <div className="stage-card" style={{ padding: 16 }}>{controls}</div>}

      {error && (
        <div className="alert alert-danger" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="stage-card">
          <div className="stage-toolbar">
            <strong style={{ fontSize: 13 }}>{inputLabel}</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              {onSwap && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={onSwap}>
                  <ArrowLeftRight size={14} /> Swap
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onInputChange?.('')}
                disabled={!inputValue}
              >
                <Trash2 size={14} /> Clear
              </button>
            </div>
          </div>
          <div style={{ padding: 16 }}>
            <textarea
              className="textarea-field"
              dir={dir}
              style={{ minHeight: 260, fontFamily: 'var(--font-mono)', fontSize: 13.5 }}
              value={inputValue}
              placeholder={placeholder}
              onChange={(e) => onInputChange?.(e.target.value)}
            />
          </div>
        </div>

        <div className="stage-card">
          <div className="stage-toolbar">
            <strong style={{ fontSize: 13 }}>{outputLabel}</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopy}
                disabled={!outputValue}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              {onDownload && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onDownload}
                  disabled={!outputValue}
                >
                  <Download size={14} /> Save
                </button>
              )}
            </div>
          </div>
          <div style={{ padding: 16 }}>
            <textarea
              className="textarea-field"
              dir={dir}
              readOnly
              style={{ minHeight: 260, fontFamily: 'var(--font-mono)', fontSize: 13.5, background: 'var(--bg-subtle)' }}
              value={outputValue || ''}
              placeholder="Result will appear here…"
            />
          </div>
        </div>
      </div>

      {stats?.length > 0 && (
        <div className="stage-card">
          <div className="stats-strip" style={{ borderTop: 0 }}>
            {stats.map((s) => (
              <div key={s.label} className="stat-item">
                <span className="stat-label">{s.label}</span>
                <span className="stat-val">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
