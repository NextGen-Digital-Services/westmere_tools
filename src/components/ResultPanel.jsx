import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, RotateCcw, Send, Archive, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { ToolIcon } from './Icon';
import { createZipFromResults } from '../services/processor';
import { getSendToTargets, getCanonicalToolUrl } from '../config/tools';
import { useApp } from '../context/AppContext';
import { formatBytes, formatPercentChange, downloadBlob } from '../utils/format';

export function ResultPanel({ tool, results, beforeUrl, onReset }) {
  const navigate = useNavigate();
  const { setHandoffFiles } = useApp();
  const [sendOpen, setSendOpen] = useState(false);
  const [zipping, setZipping] = useState(false);

  const okResults = useMemo(() => results.filter((r) => r.ok && r.blob), [results]);
  const failedResults = useMemo(() => results.filter((r) => !r.ok), [results]);
  const primary = okResults[0] || null;
  const isSingle = okResults.length === 1;

  const [afterUrl, setAfterUrl] = useState(null);
  useEffect(() => {
    if (!primary || primary.mime === 'application/pdf') {
      setAfterUrl(null);
      return;
    }
    const url = URL.createObjectURL(primary.blob);
    setAfterUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [primary]);

  const totalSource = okResults.reduce((s, r) => s + (r.sourceSize || 0), 0);
  const totalOut = okResults.reduce((s, r) => s + (r.size || 0), 0);
  const pct = formatPercentChange(totalSource, totalOut);

  const canCompare =
    Boolean(tool.compareSlider) &&
    isSingle &&
    Boolean(beforeUrl) &&
    Boolean(afterUrl) &&
    primary?.mime !== 'application/pdf';

  const handleDownloadAll = async () => {
    if (!okResults.length) return;
    if (isSingle) {
      downloadBlob(primary.blob, primary.name);
      return;
    }
    setZipping(true);
    try {
      const { blob, name } = await createZipFromResults(okResults, `westmere-${tool.slug}.zip`);
      downloadBlob(blob, name);
    } finally {
      setZipping(false);
    }
  };

  const handleSendTo = (targetTool) => {
    const outFiles = okResults
      .filter((r) => r.mime !== 'application/pdf')
      .map((r) => new File([r.blob], r.name, { type: r.mime }));
    if (outFiles.length) {
      setHandoffFiles(outFiles);
    }
    setSendOpen(false);
    navigate(getCanonicalToolUrl(targetTool));
  };

  const sendTargets = useMemo(() => getSendToTargets(tool.id), [tool.id]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <div className="stage-card">
        <div className="stage-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14, color: 'var(--success)' }}>
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>
              {okResults.length === 1
                ? 'Ready to download'
                : `${okResults.length} file${okResults.length === 1 ? '' : 's'} ready`}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleDownloadAll} disabled={!okResults.length || zipping}>
              {isSingle ? <Download size={15} /> : <Archive size={15} />}
              {zipping ? 'Creating ZIP…' : isSingle ? 'Download' : 'Download ZIP'}
            </button>
            {okResults.some((r) => r.mime !== 'application/pdf') && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSendOpen(true)}>
                <Send size={15} />
                Send to another tool
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
              <RotateCcw size={15} />
              Start over
            </button>
          </div>
        </div>

        {/* Single preview */}
        {isSingle && primary && (
          <div className="stage-canvas-area checkerboard">
            {primary.mime === 'application/pdf' ? (
              <div style={{ textAlign: 'center', padding: 32, background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
                <CheckCircle2 size={40} color="var(--success)" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ marginBottom: 6 }}>{primary.name}</h3>
                <p style={{ fontSize: 14 }}>{primary.dimensionLabel} · {formatBytes(primary.size)}</p>
              </div>
            ) : canCompare ? (
              <BeforeAfterSlider beforeUrl={beforeUrl} afterUrl={afterUrl} />
            ) : afterUrl ? (
              <img src={afterUrl} alt={primary.name} className="stage-img" />
            ) : null}
          </div>
        )}

        {/* Multiple results list */}
        {!isSingle && (
          <div className="batch-list">
            {okResults.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="batch-item">
                <div className="batch-meta">
                  <div className="batch-name">{item.name}</div>
                  <div className="batch-sub">
                    {item.width && item.height ? `${item.width} × ${item.height}px · ` : ''}
                    {formatBytes(item.size)}
                    {item.note ? ` · ${item.note}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => downloadBlob(item.blob, item.name)}
                >
                  <Download size={14} /> Save
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Stats strip */}
        {okResults.length > 0 && (
          <div className="stats-strip">
            <div className="stat-item">
              <span className="stat-label">Original Size</span>
              <span className="stat-val">{formatBytes(totalSource)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">New Size</span>
              <span className="stat-val">{formatBytes(totalOut)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Size Change</span>
              <span className={`stat-val ${pct.delta < 0 ? 'good' : ''}`}>{pct.label}</span>
            </div>
            {isSingle && primary && (
              <div className="stat-item">
                <span className="stat-label">Dimensions</span>
                <span className="stat-val">
                  {primary.dimensionLabel || (primary.width && primary.height ? `${primary.width} × ${primary.height}px` : '—')}
                </span>
              </div>
            )}
          </div>
        )}

        {primary?.note && isSingle && (
          <div style={{ padding: '10px 16px', fontSize: 13, color: 'var(--text-secondary)', borderTop: '1px solid var(--border)' }}>
            {primary.note}
          </div>
        )}
      </div>

      {failedResults.length > 0 && (
        <div className="alert alert-danger" role="alert" style={{ flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertCircle size={18} />
            {failedResults.length} file{failedResults.length === 1 ? '' : 's'} could not be processed:
          </div>
          {failedResults.map((f, i) => (
            <div key={i} style={{ fontSize: 13 }}>
              <strong>{f.sourceName}:</strong> {f.error}
            </div>
          ))}
        </div>
      )}

      {/* Send to another tool modal */}
      <AnimatePresence>
        {sendOpen && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSendOpen(false);
            }}
          >
            <motion.div
              className="modal-card"
              role="dialog"
              aria-modal="true"
              aria-label="Send output to another tool"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              <div className="cmd-header" style={{ justifyContent: 'space-between' }}>
                <h3 style={{ fontSize: 16 }}>Send result to another tool</h3>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 36, height: 36, border: 0 }}
                  onClick={() => setSendOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="send-to-grid">
                {sendTargets.map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    className="send-to-item"
                    onClick={() => handleSendTo(target)}
                  >
                    <ToolIcon name={target.icon} size={17} />
                    <span>{target.name}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
