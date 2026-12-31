import { useState, useRef, useEffect } from 'react';
import { Upload, Download, Printer, Undo2, Redo2, Trash2, PenTool, Highlighter, Square, Type, Eraser } from 'lucide-react';
import { checkDocxSignature, renderDocxContainerToPdf } from '../../../engines/pdf/officeAndOcr';
import { hasPdfSignature, getEffectivePageBox, mapVisualPointToPdf } from '../../../engines/pdf/pdfUtils';
import { openPdfJs, renderPageToCanvas } from '../../../engines/pdf/pdfjsLoader';
import { applySignature } from '../../../engines/pdf/pdfOps';
import { downloadBlob, stripExtension } from '../../../utils/format';

// 1. Word to PDF (.docx only, rejects .doc)
export function WordToPdfWorkspace() {
  const fileRef = useRef(null);
  const previewRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setLoaded(false);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkDocxSignature(bytes, file.name);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setFileName(file.name);
    try {
      const { renderAsync } = await import('docx-preview');
      if (previewRef.current) {
        previewRef.current.innerHTML = '';
        await renderAsync(bytes, previewRef.current, undefined, { inWrapper: true });
      }
      setLoaded(true);
    } catch (err) {
      setError(`Could not render DOCX: ${err?.message || 'File may be corrupt.'}`);
    }
  };

  const handleDirectPdf = async () => {
    if (!previewRef.current) return;
    setBusy(true);
    try {
      const blob = await renderDocxContainerToPdf(previewRef.current);
      downloadBlob(blob, `${stripExtension(fileName)}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert alert-danger" role="alert"><span>{error}</span></div>}
      <div className="stage-card no-print">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>{fileName || 'Upload a .docx file'}</strong>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input ref={fileRef} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Choose DOCX</button>
            {loaded && (
              <>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> Print / Save as PDF (recommended)</button>
                <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={handleDirectPdf}><Download size={14} /> {busy ? 'Exporting…' : 'Download PDF (image-based)'}</button>
              </>
            )}
          </div>
        </div>
        <div style={{ padding: '8px 16px', fontSize: 12.5, color: 'var(--text-muted)' }}>
          DOCX only (legacy binary .doc rejected). Print / Save as PDF preserves selectable text; direct Download PDF is image-based. Complex layouts may vary.
        </div>
      </div>
      <div ref={previewRef} className="print-only-sheet stage-card" style={{ padding: 20, minHeight: 200, background: '#FFFFFF', color: '#111', overflowX: 'auto' }} />
    </div>
  );
}

// 2. Sign PDF (visual signature only)
export function SignPdfWorkspace() {
  const fileRef = useRef(null);
  const sigPadRef = useRef(null);
  const drawingRef = useRef(false);
  const [pdfBytes, setPdfBytes] = useState(null);
  const [fileName, setFileName] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [sigMode, setSigMode] = useState('draw');
  const [typedName, setTypedName] = useState('Asha Patel');
  const [addDate, setAddDate] = useState(true);
  const [pos, setPos] = useState({ x: 0.6, y: 0.78, w: 0.28, h: 0.1 });
  const [pageNum, setPageNum] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadPdf = async (file) => {
    setError('');
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasPdfSignature(bytes)) {
      setError('Not a valid PDF file (missing %PDF- signature).');
      return;
    }
    setPdfBytes(bytes);
    setFileName(file.name);
    const doc = await openPdfJs(bytes);
    setPageCount(doc.numPages);
    setPageNum(1);
    const { canvas } = await renderPageToCanvas(doc, 1, { scale: 1.1 });
    setPageUrl(canvas.toDataURL('image/png'));
  };

  const getSigPngBytes = async () => {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 160;
    const ctx = c.getContext('2d');
    if (sigMode === 'type') {
      ctx.font = 'italic 600 58px Georgia, serif';
      ctx.fillStyle = '#0B1F3A';
      ctx.textBaseline = 'middle';
      ctx.fillText(typedName || 'Signature', 20, 80);
    } else if (sigPadRef.current) {
      ctx.drawImage(sigPadRef.current, 0, 0, 480, 160);
    }
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  };

  const applyAndDownload = async () => {
    if (!pdfBytes) return;
    setBusy(true);
    try {
      const sigBytes = await getSigPngBytes();
      const res = await applySignature(pdfBytes, {
        signaturePngBytes: sigBytes,
        placements: [{ pageNum, xNorm: pos.x, yNorm: pos.y, wNorm: pos.w, hNorm: pos.h }],
        addDate,
      });
      downloadBlob(new Blob([res.bytes], { type: 'application/pdf' }), `${stripExtension(fileName)}_signed.pdf`);
    } catch (err) {
      setError(err?.message || 'Could not sign PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="alert alert-warning">
        <span>This places a <strong>visual signature</strong> flattened onto the page — NOT a certificate-based cryptographic digital signature.</span>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}

      {!pdfBytes ? (
        <div className="dropzone" style={{ maxWidth: 700, margin: '0 auto', width: '100%' }} onClick={() => fileRef.current?.click()}>
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(e) => { loadPdf(e.target.files?.[0]); e.target.value = ''; }} />
          <Upload size={28} color="var(--primary)" />
          <div className="dropzone-title">Upload a PDF to sign</div>
        </div>
      ) : (
        <div className="workspace-grid">
          <div className="stage-card">
            <div className="stage-toolbar">
              <strong style={{ fontSize: 13 }}>Click preview to place signature (Page {pageNum}/{pageCount})</strong>
            </div>
            <div className="stage-canvas-area checkerboard">
              <div
                style={{ position: 'relative', display: 'inline-block', cursor: 'crosshair' }}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const nx = Math.max(0, Math.min(1 - pos.w, (e.clientX - r.left) / r.width - pos.w / 2));
                  const ny = Math.max(0, Math.min(1 - pos.h, (e.clientY - r.top) / r.height - pos.h / 2));
                  setPos((p) => ({ ...p, x: nx, y: ny }));
                }}
              >
                <img src={pageUrl} alt="PDF preview" style={{ maxHeight: '60vh', display: 'block' }} />
                <div
                  style={{
                    position: 'absolute',
                    left: `${pos.x * 100}%`,
                    top: `${pos.y * 100}%`,
                    width: `${pos.w * 100}%`,
                    height: `${pos.h * 100}%`,
                    border: '2px dashed var(--primary)',
                    background: 'rgba(201,162,75,0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#0B1F3A',
                    pointerEvents: 'none',
                  }}
                >
                  Signature
                </div>
              </div>
            </div>
          </div>

          <aside className="controls-panel">
            <div className="segmented">
              <button type="button" className={sigMode === 'draw' ? 'active' : ''} onClick={() => setSigMode('draw')}>Draw</button>
              <button type="button" className={sigMode === 'type' ? 'active' : ''} onClick={() => setSigMode('type')}>Type</button>
            </div>
            {sigMode === 'draw' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <canvas
                  ref={sigPadRef}
                  width={300}
                  height={100}
                  style={{ border: '1px solid var(--border-strong)', borderRadius: 8, background: '#FFFFFF', width: '100%', touchAction: 'none' }}
                  onPointerDown={(e) => {
                    drawingRef.current = true;
                    const ctx = e.currentTarget.getContext('2d');
                    const r = e.currentTarget.getBoundingClientRect();
                    ctx.beginPath();
                    ctx.lineWidth = 2.5;
                    ctx.strokeStyle = '#0B1F3A';
                    ctx.moveTo(((e.clientX - r.left) / r.width) * 300, ((e.clientY - r.top) / r.height) * 100);
                  }}
                  onPointerMove={(e) => {
                    if (!drawingRef.current) return;
                    const ctx = e.currentTarget.getContext('2d');
                    const r = e.currentTarget.getBoundingClientRect();
                    ctx.lineTo(((e.clientX - r.left) / r.width) * 300, ((e.clientY - r.top) / r.height) * 100);
                    ctx.stroke();
                  }}
                  onPointerUp={() => { drawingRef.current = false; }}
                />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => sigPadRef.current?.getContext('2d').clearRect(0, 0, 300, 100)}>Clear pad</button>
              </div>
            ) : (
              <input className="input-field" value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder="Type your name" />
            )}
            <label className="checkbox-row"><input type="checkbox" checked={addDate} onChange={(e) => setAddDate(e.target.checked)} /><span>Include today&apos;s date</span></label>
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={applyAndDownload}>
              <Download size={16} /> {busy ? 'Applying…' : 'Sign & Download PDF'}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}

// 3. PDF Editor (overlay annotations with Undo/Redo — does NOT edit existing text)
export function PdfEditorWorkspace() {
  const fileRef = useRef(null);
  const overlayRef = useRef(null);
  const [pdfBytes, setPdfBytes] = useState(null);
  const [fileName, setFileName] = useState('');
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [pageUrl, setPageUrl] = useState('');
  const [tool, setTool] = useState('pen'); // pen | highlight | rect | whiteout | text
  const [color, setColor] = useState('#0B1F3A');
  const [textVal, setTextVal] = useState('Note');
  const [items, setItems] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [drawing, setDrawing] = useState(null);
  const [error, setError] = useState('');

  const renderPage = async (doc, p) => {
    const { canvas } = await renderPageToCanvas(doc, p, { scale: 1.2 });
    setPageUrl(canvas.toDataURL('image/png'));
  };

  const loadPdf = async (file) => {
    setError('');
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasPdfSignature(bytes)) {
      setError('Not a valid PDF file.');
      return;
    }
    const doc = await openPdfJs(bytes);
    setPdfBytes(bytes);
    setFileName(file.name);
    setPdfDoc(doc);
    setPageCount(doc.numPages);
    setPageNum(1);
    setItems([]);
    renderPage(doc, 1);
  };

  useEffect(() => {
    const c = overlayRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const drawAll = [...items.filter((i) => i.page === pageNum), ...(drawing ? [drawing] : [])];
    for (const it of drawAll) {
      ctx.save();
      if (it.kind === 'pen') {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        it.pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x * c.width, y * c.height) : ctx.lineTo(x * c.width, y * c.height)));
        ctx.stroke();
      } else if (it.kind === 'highlight') {
        ctx.fillStyle = 'rgba(255, 230, 0, 0.35)';
        ctx.fillRect(it.x * c.width, it.y * c.height, it.w * c.width, it.h * c.height);
      } else if (it.kind === 'whiteout') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(it.x * c.width, it.y * c.height, it.w * c.width, it.h * c.height);
      } else if (it.kind === 'rect') {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(it.x * c.width, it.y * c.height, it.w * c.width, it.h * c.height);
      } else if (it.kind === 'text') {
        ctx.fillStyle = it.color;
        ctx.font = '700 20px Inter, sans-serif';
        ctx.fillText(it.text, it.x * c.width, it.y * c.height);
      }
      ctx.restore();
    }
  }, [items, drawing, pageNum, pageUrl]);

  const exportEditedPdf = async () => {
    if (!pdfBytes || !overlayRef.current) return;
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(pdfBytes);
    const pngBlob = await new Promise((res) => overlayRef.current.toBlob(res, 'image/png'));
    const img = await doc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
    const page = doc.getPage(pageNum - 1);
    const box = getEffectivePageBox(page);
    const { px, py } = mapVisualPointToPdf(box, box.displayW / 2, box.displayH / 2);
    page.drawImage(img, { x: px - box.displayW / 2, y: py - box.displayH / 2, width: box.displayW, height: box.displayH });
    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), `${stripExtension(fileName)}_edited.pdf`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="alert alert-warning">
        <span>Overlay editor only — does <strong>not</strong> edit existing PDF text. A whiteout box only hides content visually and is <strong>not secure redaction</strong>.</span>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {!pdfBytes ? (
        <div className="dropzone" style={{ maxWidth: 700, margin: '0 auto', width: '100%' }} onClick={() => fileRef.current?.click()}>
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(e) => { loadPdf(e.target.files?.[0]); e.target.value = ''; }} />
          <Upload size={28} color="var(--primary)" />
          <div className="dropzone-title">Upload a PDF to annotate</div>
        </div>
      ) : (
        <div className="workspace-grid">
          <div className="stage-card">
            <div className="stage-toolbar">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={pageNum <= 1} onClick={() => { setPageNum(pageNum - 1); renderPage(pdfDoc, pageNum - 1); }}>Prev</button>
                <span style={{ fontSize: 13, alignSelf: 'center' }}>Page {pageNum}/{pageCount}</span>
                <button type="button" className="btn btn-secondary btn-sm" disabled={pageNum >= pageCount} onClick={() => { setPageNum(pageNum + 1); renderPage(pdfDoc, pageNum + 1); }}>Next</button>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} disabled={!items.length} onClick={() => { setRedoStack((r) => [items[items.length - 1], ...r]); setItems((p) => p.slice(0, -1)); }}><Undo2 size={15} /></button>
                <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} disabled={!redoStack.length} onClick={() => { setItems((p) => [...p, redoStack[0]]); setRedoStack((r) => r.slice(1)); }}><Redo2 size={15} /></button>
                <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => setItems([])}><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="stage-canvas-area checkerboard">
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <img src={pageUrl} alt="PDF page" style={{ maxHeight: '62vh', display: 'block' }} />
                <canvas
                  ref={overlayRef}
                  width={800}
                  height={1040}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none' }}
                  onPointerDown={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const x = (e.clientX - r.left) / r.width;
                    const y = (e.clientY - r.top) / r.height;
                    setRedoStack([]);
                    if (tool === 'text') {
                      setItems((p) => [...p, { kind: 'text', page: pageNum, x, y, text: textVal, color }]);
                    } else if (tool === 'pen') {
                      setDrawing({ kind: 'pen', page: pageNum, pts: [[x, y]], color });
                    } else {
                      setDrawing({ kind: tool, page: pageNum, x, y, w: 0, h: 0, color });
                    }
                  }}
                  onPointerMove={(e) => {
                    if (!drawing) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    const x = (e.clientX - r.left) / r.width;
                    const y = (e.clientY - r.top) / r.height;
                    if (drawing.kind === 'pen') setDrawing((d) => ({ ...d, pts: [...d.pts, [x, y]] }));
                    else setDrawing((d) => ({ ...d, w: x - d.x, h: y - d.y }));
                  }}
                  onPointerUp={() => {
                    if (!drawing) return;
                    setItems((p) => [...p, drawing]);
                    setDrawing(null);
                  }}
                />
              </div>
            </div>
          </div>

          <aside className="controls-panel">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {[
                ['pen', 'Pen', PenTool],
                ['highlight', 'Highlight', Highlighter],
                ['rect', 'Shape', Square],
                ['whiteout', 'Whiteout', Eraser],
                ['text', 'Text', Type],
              ].map(([id, label, Icon]) => (
                <button key={id} type="button" className={`btn btn-sm ${tool === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTool(id)}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
            {tool === 'text' && <input className="input-field" value={textVal} onChange={(e) => setTextVal(e.target.value)} placeholder="Annotation text" />}
            <input type="color" className="color-swatch-input" value={color} onChange={(e) => setColor(e.target.value)} />
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={exportEditedPdf}>
              <Download size={16} /> Export Edited PDF
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
