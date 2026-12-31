import { useState, useRef } from 'react';
import { Upload, ArrowUp, ArrowDown, Trash2, Merge, Download, RotateCcw } from 'lucide-react';
import { hasPdfSignature, PDF_MAX_FILE_BYTES } from '../../../engines/pdf/pdfUtils';
import { mergePdfs } from '../../../engines/pdf/pdfOps';
import { formatBytes, downloadBlob, stripExtension } from '../../../utils/format';

export function PdfMergeWorkspace() {
  const [files, setFiles] = useState([]); // { id, name, size, bytes, range }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);

  const addFiles = async (fileList) => {
    setError('');
    setResult(null);
    const added = [];
    for (const f of Array.from(fileList || [])) {
      if (f.size === 0) {
        setError(`"${f.name}" is empty (0 bytes).`);
        continue;
      }
      if (f.size > PDF_MAX_FILE_BYTES) {
        setError(`"${f.name}" exceeds the ${formatBytes(PDF_MAX_FILE_BYTES)} safety limit.`);
        continue;
      }
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (!hasPdfSignature(bytes)) {
        setError(`"${f.name}" is not a valid PDF (missing %PDF- signature).`);
        continue;
      }
      added.push({ id: `${Date.now()}-${Math.random()}`, name: f.name, size: f.size, bytes, range: '' });
    }
    if (added.length) setFiles((p) => [...p, ...added]);
  };

  const move = (idx, dir) => {
    const t = idx + dir;
    setFiles((p) => {
      if (t < 0 || t >= p.length) return p;
      const copy = [...p];
      const [item] = copy.splice(idx, 1);
      copy.splice(t, 0, item);
      return copy;
    });
  };

  const runMerge = async () => {
    setError('');
    setBusy(true);
    setProgress({ percent: 0, message: 'Starting merge…' });
    try {
      const res = await mergePdfs(files, setProgress);
      const blob = new Blob([res.bytes], { type: 'application/pdf' });
      const name = `${stripExtension(files[0].name)}_merged.pdf`;
      setResult({ blob, name, pageCount: res.pageCount, size: blob.size });
    } catch (err) {
      setError(err?.message || 'Could not merge PDF files.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert alert-danger" role="alert"><span>{error}</span></div>}

      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>{files.length} PDF{files.length === 1 ? '' : 's'} queued</strong>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input ref={fileRef} type="file" accept=".pdf,application/pdf" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Add PDFs</button>
            {files.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setFiles([]); setResult(null); setError(''); }}><RotateCcw size={14} /> Clear</button>
            )}
          </div>
        </div>

        {files.length === 0 ? (
          <div
            className="dropzone"
            style={{ margin: 16 }}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer?.files); }}
          >
            <Upload size={28} color="var(--primary)" />
            <div className="dropzone-title">Drop 2 or more PDF files to merge</div>
            <div className="dropzone-meta">Validated by real %PDF- signature · Max {formatBytes(PDF_MAX_FILE_BYTES)} each · Processed locally.</div>
          </div>
        ) : (
          <div className="batch-list">
            {files.map((f, idx) => (
              <div key={f.id} className="batch-item" style={{ flexWrap: 'wrap' }}>
                <span className="badge">{idx + 1}</span>
                <div className="batch-meta" style={{ minWidth: 160 }}>
                  <div className="batch-name">{f.name}</div>
                  <div className="batch-sub">{formatBytes(f.size)}</div>
                </div>
                <input
                  className="input-field"
                  style={{ width: 150, minHeight: 38, fontSize: 12.5 }}
                  placeholder="Range (opt: 1-3)"
                  value={f.range}
                  onChange={(e) => setFiles((p) => p.map((x) => (x.id === f.id ? { ...x, range: e.target.value } : x)))}
                />
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Move up"><ArrowUp size={15} /></button>
                  <button type="button" className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => move(idx, 1)} disabled={idx === files.length - 1} aria-label="Move down"><ArrowDown size={15} /></button>
                  <button type="button" className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => setFiles((p) => p.filter((x) => x.id !== f.id))} aria-label="Remove"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {busy && (
        <div className="progress-box">
          <div className="progress-head"><span>{progress.message}</span><span>{progress.percent}%</span></div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.max(5, progress.percent)}%` }} /></div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary btn-lg" disabled={busy || files.length < 1} onClick={runMerge}>
          <Merge size={18} /> {busy ? 'Merging…' : 'Merge PDFs'}
        </button>
        {result && (
          <button type="button" className="btn btn-accent btn-lg" onClick={() => downloadBlob(result.blob, result.name)}>
            <Download size={18} /> Download {result.name} ({result.pageCount} pages · {formatBytes(result.size)})
          </button>
        )}
      </div>
    </div>
  );
}
