import { Copy, Check, Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';

/**
 * Reusable Generator Template (for Developer, SEO, Text, and AI generators).
 */
export function GeneratorToolTemplate({
  controls,
  output,
  outputText,
  outputTitle = 'Generated output',
  onRegenerate,
  onDownload,
  busy = false,
  error,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>{outputTitle}</strong>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {onRegenerate && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRegenerate} disabled={busy}>
                <RefreshCw size={14} /> Regenerate
              </button>
            )}
            {outputText && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
            {onDownload && outputText && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onDownload}>
                <Download size={14} /> Download
              </button>
            )}
          </div>
        </div>
        <div style={{ padding: 20 }}>
          {error ? (
            <div className="alert alert-danger" role="alert">
              <span>{error}</span>
            </div>
          ) : (
            output
          )}
        </div>
      </div>
      <aside className="controls-panel">{controls}</aside>
    </div>
  );
}
