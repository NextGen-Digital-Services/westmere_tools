import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Download,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Lock,
  Play,
  Send,
  XCircle,
} from 'lucide-react';
import { PDF_TOOLS } from '../../../config/pdfTools';
import { useApp } from '../../../context/AppContext';
import {
  hasPdfSignature,
  parsePageRanges,
  hasComplexScript,
  PDF_MAX_FILE_BYTES,
} from '../../../engines/pdf/pdfUtils';
import { openPdfJs, renderPageToCanvas } from '../../../engines/pdf/pdfjsLoader';
import { qpdfDecrypt, qpdfEncrypt } from '../../../engines/pdf/qpdfEngine';
import {
  splitPdf,
  compressPdf,
  rotatePdf,
  deletePages,
  extractPages,
  reorderPages,
  pdfToJpg,
  addWatermark,
  addPageNumbers,
  readPdfMetadata,
  removePdfMetadata,
} from '../../../engines/pdf/pdfOps';
import { pdfToWord } from '../../../engines/pdf/officeAndOcr';
import { formatBytes, downloadBlob, stripExtension, isAbortError } from '../../../utils/format';

function LazyPageThumb({ pdfDoc, pageNum, selected, onSelect, onMoveLeft, onMoveRight, showReorder }) {
  const hostRef = useRef(null);
  const [dataUrl, setDataUrl] = useState(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || !pdfDoc || dataUrl) return;
    let active = true;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        obs.disconnect();
        renderPageToCanvas(pdfDoc, pageNum, { scale: 0.24, maxCanvasDim: 220 })
          .then(({ canvas }) => {
            if (active) setDataUrl(canvas.toDataURL('image/jpeg', 0.7));
            canvas.width = 0;
            canvas.height = 0;
          })
          .catch(() => {});
      },
      { rootMargin: '200px' }
    );
    obs.observe(el);
    return () => {
      active = false;
      obs.disconnect();
    };
  }, [pdfDoc, pageNum, dataUrl]);

  return (
    <div
      ref={hostRef}
      style={{
        border: `2px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
        background: selected ? 'var(--primary-soft)' : 'var(--bg)',
        borderRadius: 10,
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <button
        type="button"
        onClick={(e) => onSelect?.(e)}
        style={{ border: 0, background: 'transparent', padding: 0, width: '100%', cursor: 'pointer' }}
        aria-label={`Select page ${pageNum}`}
        aria-pressed={selected}
      >
        {dataUrl ? (
          <img src={dataUrl} alt={`Page ${pageNum}`} style={{ width: '100%', height: 120, objectFit: 'contain', background: '#FFF', borderRadius: 4 }} />
        ) : (
          <div style={{ width: '100%', height: 120, background: 'var(--bg-subtle)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            Page {pageNum}
          </div>
        )}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', fontSize: 12, fontWeight: 700 }}>
        <span>#{pageNum}</span>
        {showReorder && (
          <span style={{ display: 'flex', gap: 2 }}>
            <button type="button" className="icon-btn" style={{ width: 26, height: 26 }} onClick={onMoveLeft} aria-label={`Move page ${pageNum} left`}><ArrowLeft size={12} /></button>
            <button type="button" className="icon-btn" style={{ width: 26, height: 26 }} onClick={onMoveRight} aria-label={`Move page ${pageNum} right`}><ArrowRight size={12} /></button>
          </span>
        )}
      </div>
    </div>
  );
}

export function PdfSharedWorkspace({ tool }) {
  const navigate = useNavigate();
  const { setHandoffFiles, consumeHandoffFiles } = useApp();
  const fileRef = useRef(null);
  const abortRef = useRef(null);

  const [fileInfo, setFileInfo] = useState(null); // { name, size, bytes }
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [order, setOrder] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [lastClicked, setLastClicked] = useState(null);
  const [rangeInput, setRangeInput] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [decryptPw, setDecryptPw] = useState('');

  // Tool-specific options
  const [splitMode, setSplitMode] = useState('every-n');
  const [everyN, setEveryN] = useState(3);
  const [compressMode, setCompressMode] = useState('lossless');
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(82);
  const [rotDeg, setRotDeg] = useState(90);
  const [extractCombine, setExtractCombine] = useState(true);
  const [useOcr, setUseOcr] = useState(false);
  const [ocrLang, setOcrLang] = useState('eng');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.25);
  const [wmRotation, setWmRotation] = useState(-35);
  const [wmSize, setWmSize] = useState(42);
  const [wmColor, setWmColor] = useState('#0B1F3A');
  const [wmPos, setWmPos] = useState('center');
  const [pnFormat, setPnFormat] = useState('n_of_total');
  const [pnPos, setPnPos] = useState('bottom-center');
  const [pnStart, setPnStart] = useState(1);
  const [pnSkipFirst, setPnSkipFirst] = useState(false);
  const [protectPw, setProtectPw] = useState('');
  const [protectConfirm, setProtectConfirm] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowModify, setAllowModify] = useState(false);
  const [allowExtract, setAllowExtract] = useState(false);
  const [unlockPw, setUnlockPw] = useState('');
  const [unlockAuth, setUnlockAuth] = useState(false);

  const [metaBefore, setMetaBefore] = useState(null);
  const [metaAfter, setMetaAfter] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const loadBytes = async (name, bytes) => {
    setError('');
    setResult(null);
    setMetaAfter(null);
    if (!bytes.length) {
      setError('This file is empty (0 bytes).');
      return;
    }
    if (bytes.length > PDF_MAX_FILE_BYTES) {
      setError(`File is ${formatBytes(bytes.length)}, exceeding the ${formatBytes(PDF_MAX_FILE_BYTES)} safety limit.`);
      return;
    }
    if (!hasPdfSignature(bytes)) {
      setError(`"${name}" is not a valid PDF file (missing %PDF- signature).`);
      return;
    }

    setFileInfo({ name, size: bytes.length, bytes });
    setNeedsPassword(false);

    if (tool.id === 'unlock-pdf') {
      setPageCount(0);
      return;
    }

    try {
      const doc = await openPdfJs(bytes);
      setPdfDoc(doc);
      setPageCount(doc.numPages);
      const initOrder = Array.from({ length: doc.numPages }, (_, i) => i + 1);
      setOrder(initOrder);
      setSelected(new Set(initOrder));
      if (tool.id === 'metadata-remover') {
        readPdfMetadata(bytes).then(setMetaBefore).catch(() => {});
      }
    } catch (err) {
      if (/password/i.test(err?.name || '') || /password/i.test(err?.message || '')) {
        setNeedsPassword(true);
      } else {
        setError(`Could not open PDF: ${err?.message || 'The file may be corrupt.'}`);
      }
    }
  };

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming?.length && /\.pdf$/i.test(incoming[0].name)) {
      incoming[0].arrayBuffer().then((buf) => loadBytes(incoming[0].name, new Uint8Array(buf)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileInput = async (files) => {
    const f = files?.[0];
    if (!f) return;
    loadBytes(f.name, new Uint8Array(await f.arrayBuffer()));
  };

  const handleDecryptPrompt = async () => {
    if (!fileInfo) return;
    try {
      const decrypted = await qpdfDecrypt(fileInfo.bytes, decryptPw);
      setDecryptPw('');
      loadBytes(fileInfo.name, decrypted);
    } catch (err) {
      setError(err.message);
    }
  };

  const applyRange = () => {
    const parsed = parsePageRanges(rangeInput, pageCount);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError('');
    setSelected(new Set(parsed.pages));
  };

  const handleSelectPage = (pageNum, event) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (event?.shiftKey && lastClicked !== null) {
        const [a, b] = [Math.min(lastClicked, pageNum), Math.max(lastClicked, pageNum)];
        for (let p = a; p <= b; p++) next.add(p);
      } else if (next.has(pageNum)) {
        next.delete(pageNum);
      } else {
        next.add(pageNum);
      }
      return next;
    });
    setLastClicked(pageNum);
  };

  const moveOrder = (idx, dir) => {
    const target = idx + dir;
    setOrder((p) => {
      if (target < 0 || target >= p.length) return p;
      const copy = [...p];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const runAction = async () => {
    if (!fileInfo) return;
    setError('');
    setResult(null);
    setBusy(true);
    setProgress({ percent: 5, message: 'Starting…' });
    const controller = new AbortController();
    abortRef.current = controller;
    const baseName = stripExtension(fileInfo.name);
    const selList = [...selected].sort((a, b) => a - b);

    try {
      if (tool.id === 'split-pdf') {
        const res = await splitPdf(fileInfo.bytes, { mode: splitMode, rangeStr: rangeInput, everyN, baseName }, setProgress);
        setResult({
          blob: res.zipBlob,
          name: `${baseName}_split.zip`,
          summary: `Created ${res.outputs.length} PDF files (${res.outputs.map((o) => o.pageCount).join(', ')} pages).`,
        });
      } else if (tool.id === 'compress-pdf') {
        const res = await compressPdf(fileInfo.bytes, { mode: compressMode, dpi, quality }, setProgress, controller.signal);
        const pct = (((res.newSize - res.originalSize) / res.originalSize) * 100).toFixed(1);
        setResult({
          blob: new Blob([res.bytes], { type: 'application/pdf' }),
          name: `${baseName}_compressed.pdf`,
          summary: `${formatBytes(res.originalSize)} → ${formatBytes(res.newSize)} (${pct}%). ${res.note}`,
          sendable: true,
        });
      } else if (tool.id === 'rotate-pdf') {
        const res = await rotatePdf(fileInfo.bytes, { pageNums: selList, addDegrees: rotDeg });
        setResult({
          blob: new Blob([res.bytes], { type: 'application/pdf' }),
          name: `${baseName}_rotated.pdf`,
          summary: `Rotated ${selList.length || res.pageCount} pages by +${rotDeg}°.`,
          sendable: true,
        });
      } else if (tool.id === 'delete-pages') {
        const res = await deletePages(fileInfo.bytes, selList);
        setResult({
          blob: new Blob([res.bytes], { type: 'application/pdf' }),
          name: `${baseName}_trimmed.pdf`,
          summary: `Deleted ${selList.length} pages. ${res.pageCount} pages remain.`,
          sendable: true,
        });
      } else if (tool.id === 'extract-pages') {
        const res = await extractPages(fileInfo.bytes, { pageNums: selList, combine: extractCombine, baseName });
        if (res.combined) {
          setResult({ blob: new Blob([res.bytes], { type: 'application/pdf' }), name: res.name, summary: `Extracted ${res.pageCount} pages.`, sendable: true });
        } else {
          setResult({ blob: res.zipBlob, name: `${baseName}_extracted.zip`, summary: `Extracted ${res.outputs.length} separate PDFs.` });
        }
      } else if (tool.id === 'reorder-pages') {
        const res = await reorderPages(fileInfo.bytes, order);
        setResult({ blob: new Blob([res.bytes], { type: 'application/pdf' }), name: `${baseName}_reordered.pdf`, summary: `Saved ${res.pageCount} pages in new order.`, sendable: true });
      } else if (tool.id === 'pdf-to-jpg') {
        const res = await pdfToJpg(fileInfo.bytes, { pageNums: selList, dpi, quality, baseName }, setProgress, controller.signal);
        if (res.zipBlob) {
          setResult({ blob: res.zipBlob, name: `${baseName}_jpg.zip`, summary: `Exported ${res.outputs.length} JPG images at ${dpi} DPI.` });
        } else {
          setResult({ blob: res.outputs[0].blob, name: res.outputs[0].name, summary: `Exported 1 JPG image at ${dpi} DPI.` });
        }
      } else if (tool.id === 'pdf-to-word') {
        const res = await pdfToWord(fileInfo.bytes, { useOcr, ocrLang, onProgress: setProgress, signal: controller.signal });
        setResult({
          blob: res.blob,
          name: `${baseName}.docx`,
          summary: `Converted ${res.pageCount} pages to .docx${res.ocrUsedPages ? ` (OCR on ${res.ocrUsedPages} page(s))` : ''}. Tables & complex layouts may change.`,
        });
      } else if (tool.id === 'pdf-watermark') {
        const res = await addWatermark(fileInfo.bytes, {
          text: wmText,
          opacity: wmOpacity,
          rotation: wmRotation,
          fontSize: wmSize,
          color: wmColor,
          position: wmPos,
          pageNums: selList,
        });
        setResult({
          blob: new Blob([res.bytes], { type: 'application/pdf' }),
          name: `${baseName}_watermarked.pdf`,
          summary: res.usedCanvasForComplexScript
            ? 'Watermark added via high-res canvas (preserves Hindi/Urdu shaping; text is non-selectable).'
            : 'Watermark applied cleanly across selected pages.',
          sendable: true,
        });
      } else if (tool.id === 'page-numbers') {
        const res = await addPageNumbers(fileInfo.bytes, {
          format: pnFormat,
          position: pnPos,
          startNumber: pnStart,
          skipFirstPage: pnSkipFirst,
        });
        setResult({
          blob: new Blob([res.bytes], { type: 'application/pdf' }),
          name: `${baseName}_numbered.pdf`,
          summary: `Added page numbers to ${res.pageCount} pages.`,
          sendable: true,
        });
      } else if (tool.id === 'protect-pdf') {
        if (!protectPw || protectPw !== protectConfirm) {
          throw new Error('Passwords do not match.');
        }
        setProgress({ percent: 45, message: 'Encrypting with AES-256 via qpdf WASM…' });
        const enc = await qpdfEncrypt(fileInfo.bytes, {
          userPassword: protectPw,
          allowPrint,
          allowModify,
          allowExtract,
        });
        setResult({
          blob: new Blob([enc], { type: 'application/pdf' }),
          name: `${baseName}_protected.pdf`,
          summary: 'Protected with AES-256 encryption. Remember: a lost password cannot be recovered.',
        });
      } else if (tool.id === 'unlock-pdf') {
        if (!unlockAuth) throw new Error('Confirm that you are authorised to unlock this file.');
        setProgress({ percent: 45, message: 'Decrypting with qpdf WASM…' });
        const dec = await qpdfDecrypt(fileInfo.bytes, unlockPw);
        setResult({
          blob: new Blob([dec], { type: 'application/pdf' }),
          name: `${baseName}_unlocked.pdf`,
          summary: 'Password protection removed cleanly in memory.',
          sendable: true,
        });
      } else if (tool.id === 'metadata-remover') {
        const res = await removePdfMetadata(fileInfo.bytes);
        setMetaAfter(res.verified);
        setResult({
          blob: new Blob([res.bytes], { type: 'application/pdf' }),
          name: `${baseName}_clean.pdf`,
          summary: 'Removed Info dictionary & XMP metadata. Verified below by re-reading output.',
          sendable: true,
        });
      }
    } catch (err) {
      if (!isAbortError(err)) {
        setError(err?.message || 'Processing failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const resetAll = () => {
    abortRef.current?.abort();
    setFileInfo(null);
    setPdfDoc(null);
    setPageCount(0);
    setOrder([]);
    setSelected(new Set());
    setMetaBefore(null);
    setMetaAfter(null);
    setResult(null);
    setError('');
    setNeedsPassword(false);
  };

  const sendToOtherPdf = (target) => {
    if (!result?.blob) return;
    setHandoffFiles([new File([result.blob], result.name, { type: 'application/pdf' })]);
    navigate(`/pdf-tools/${target.slug}`);
  };

  const showGrid =
    pdfDoc &&
    ['split-pdf', 'rotate-pdf', 'delete-pages', 'extract-pages', 'reorder-pages', 'pdf-to-jpg', 'pdf-watermark'].includes(tool.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && <div className="alert alert-danger" role="alert"><span>{error}</span></div>}

      {!fileInfo ? (
        <div
          className="dropzone"
          style={{ maxWidth: 760, margin: '0 auto', width: '100%' }}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); handleFileInput(e.dataTransfer?.files); }}
        >
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(e) => { handleFileInput(e.target.files); e.target.value = ''; }} />
          <Upload size={28} color="var(--primary)" />
          <div className="dropzone-title">Drop a PDF for {tool.name}</div>
          <div className="dropzone-meta">Validated by real %PDF- signature · Max {formatBytes(PDF_MAX_FILE_BYTES)} · Files never leave your device.</div>
        </div>
      ) : needsPassword ? (
        <div className="stage-card" style={{ padding: 24, maxWidth: 460, margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}><Lock size={18} /> Encrypted PDF</div>
          <p style={{ fontSize: 13.5 }}>Enter the password to decrypt <strong>{fileInfo.name}</strong> in memory (never stored).</p>
          <input type="password" className="input-field" value={decryptPw} onChange={(e) => setDecryptPw(e.target.value)} placeholder="PDF password" />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={handleDecryptPrompt}>Decrypt</button>
            <button type="button" className="btn btn-ghost" onClick={resetAll}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="workspace-grid">
          <div className="stage-card">
            <div className="stage-toolbar">
              <div className="stage-file-meta">
                <strong>{fileInfo.name}</strong>
                <span>{formatBytes(fileInfo.size)}</span>
                {pageCount > 0 && <span>{pageCount} pages</span>}
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetAll}><RotateCcw size={14} /> Start over</button>
            </div>

            {showGrid && (
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(new Set(order))}>All</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(new Set())}>None</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(new Set(order.filter((p) => p % 2 === 1)))}>Odd</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelected(new Set(order.filter((p) => p % 2 === 0)))}>Even</button>
                  {tool.id === 'reorder-pages' && (
                    <>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOrder((p) => [...p].reverse())}>Reverse</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOrder(Array.from({ length: pageCount }, (_, i) => i + 1))}>Reset order</button>
                    </>
                  )}
                  <input
                    className="input-field"
                    style={{ width: 150, minHeight: 36, fontSize: 12.5 }}
                    placeholder="e.g. 1-3,5,8-"
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                  />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={applyRange}>Select</button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 10, maxHeight: '56vh', overflowY: 'auto' }}>
                  {order.map((p, idx) => (
                    <LazyPageThumb
                      key={p}
                      pdfDoc={pdfDoc}
                      pageNum={p}
                      selected={selected.has(p)}
                      showReorder={tool.id === 'reorder-pages'}
                      onSelect={(e) => handleSelectPage(p, e)}
                      onMoveLeft={() => moveOrder(idx, -1)}
                      onMoveRight={() => moveOrder(idx, 1)}
                    />
                  ))}
                </div>
              </div>
            )}

            {tool.id === 'metadata-remover' && metaBefore && (
              <div style={{ padding: 16 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                      <th style={{ padding: 8 }}>Field</th>
                      <th style={{ padding: 8 }}>Before</th>
                      <th style={{ padding: 8 }}>After removal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {['title', 'author', 'subject', 'keywords', 'creator', 'producer', 'creationDate', 'hasXmp'].map((k) => (
                      <tr key={k} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: 8, fontWeight: 600 }}>{k}</td>
                        <td style={{ padding: 8, fontFamily: 'var(--font-mono)', fontSize: 12 }}>{String(metaBefore[k] || '—')}</td>
                        <td style={{ padding: 8, fontFamily: 'var(--font-mono)', fontSize: 12, color: metaAfter ? 'var(--success)' : 'var(--text-muted)' }}>
                          {metaAfter ? String(metaAfter[k] || 'Removed') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {result && (
              <div style={{ padding: 16, borderTop: '1px solid var(--border)', background: 'var(--success-soft)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 700, color: 'var(--success)' }}>Done — {result.summary}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(result.blob, result.name)}>
                    <Download size={15} /> Download {result.name}
                  </button>
                  {result.sendable && (
                    <select
                      className="select-field"
                      style={{ width: 210, minHeight: 36 }}
                      defaultValue=""
                      onChange={(e) => {
                        const target = PDF_TOOLS.find((t) => t.id === e.target.value);
                        if (target) sendToOtherPdf(target);
                      }}
                    >
                      <option value="">Send to another PDF tool…</option>
                      {PDF_TOOLS.filter((t) => t.id !== tool.id && t.workspace === 'pdf-shared').map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}
          </div>

          <aside className="controls-panel">
            {tool.id === 'split-pdf' && (
              <>
                <select className="select-field" value={splitMode} onChange={(e) => setSplitMode(e.target.value)}>
                  <option value="every-n">Every N pages</option>
                  <option value="ranges">Custom ranges</option>
                  <option value="every-page">Every single page</option>
                </select>
                {splitMode === 'every-n' && <input type="number" min={1} className="input-field" value={everyN} onChange={(e) => setEveryN(Number(e.target.value))} />}
                {splitMode === 'ranges' && <input className="input-field" placeholder="e.g. 1-3, 4-10" value={rangeInput} onChange={(e) => setRangeInput(e.target.value)} />}
              </>
            )}

            {tool.id === 'compress-pdf' && (
              <>
                <div className="segmented">
                  <button type="button" className={compressMode === 'lossless' ? 'active' : ''} onClick={() => setCompressMode('lossless')}>Lossless</button>
                  <button type="button" className={compressMode === 'strong' ? 'active' : ''} onClick={() => setCompressMode('strong')}>Strong</button>
                </div>
                {compressMode === 'strong' && (
                  <>
                    <div className="alert alert-warning" style={{ fontSize: 12 }}>Strong mode removes selectable text and links.</div>
                    <label className="control-label">DPI <span>{dpi}</span></label>
                    <input type="range" className="range-input" min={72} max={200} step={12} value={dpi} onChange={(e) => setDpi(Number(e.target.value))} />
                    <label className="control-label">JPEG Quality <span>{quality}%</span></label>
                    <input type="range" className="range-input" min={30} max={90} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
                  </>
                )}
              </>
            )}

            {tool.id === 'rotate-pdf' && (
              <div className="segmented">
                {[90, 180, 270].map((d) => (
                  <button key={d} type="button" className={rotDeg === d ? 'active' : ''} onClick={() => setRotDeg(d)}>+{d}°</button>
                ))}
              </div>
            )}

            {tool.id === 'extract-pages' && (
              <label className="checkbox-row">
                <input type="checkbox" checked={extractCombine} onChange={(e) => setExtractCombine(e.target.checked)} />
                <span>Combine into one PDF (off = ZIP of separate files)</span>
              </label>
            )}

            {tool.id === 'pdf-to-jpg' && (
              <>
                <div className="segmented">
                  {[72, 150, 300].map((d) => (
                    <button key={d} type="button" className={dpi === d ? 'active' : ''} onClick={() => setDpi(d)}>{d} DPI</button>
                  ))}
                </div>
                <label className="control-label">Quality <span>{quality}%</span></label>
                <input type="range" className="range-input" min={40} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
              </>
            )}

            {tool.id === 'pdf-to-word' && (
              <>
                <div className="alert alert-info" style={{ fontSize: 12 }}>Tables and complex layouts may change during conversion.</div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={useOcr} onChange={(e) => setUseOcr(e.target.checked)} />
                  <span>Enable OCR for scanned pages (Tesseract.js)</span>
                </label>
                {useOcr && (
                  <select className="select-field" value={ocrLang} onChange={(e) => setOcrLang(e.target.value)}>
                    <option value="eng">English (eng)</option>
                    <option value="hin">Hindi (hin)</option>
                    <option value="urd">Urdu (urd)</option>
                  </select>
                )}
              </>
            )}

            {tool.id === 'pdf-watermark' && (
              <>
                <input className="input-field" value={wmText} onChange={(e) => setWmText(e.target.value)} placeholder="Watermark text" dir="auto" />
                {hasComplexScript(wmText) && (
                  <div className="alert alert-info" style={{ fontSize: 12 }}>Hindi/Urdu detected: rendered via high-res canvas (non-selectable image text).</div>
                )}
                <select className="select-field" value={wmPos} onChange={(e) => setWmPos(e.target.value)}>
                  <option value="center">Centre</option>
                  <option value="tiled">Tiled</option>
                  <option value="top-left">Top left</option>
                  <option value="bottom-right">Bottom right</option>
                </select>
                <label className="control-label">Opacity <span>{Math.round(wmOpacity * 100)}%</span></label>
                <input type="range" className="range-input" min={0.05} max={1} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} />
                <label className="control-label">Rotation <span>{wmRotation}°</span></label>
                <input type="range" className="range-input" min={-180} max={180} value={wmRotation} onChange={(e) => setWmRotation(Number(e.target.value))} />
                <label className="control-label">Font size <span>{wmSize}pt</span></label>
                <input type="range" className="range-input" min={12} max={100} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} />
                <input type="color" className="color-swatch-input" value={wmColor} onChange={(e) => setWmColor(e.target.value)} />
              </>
            )}

            {tool.id === 'page-numbers' && (
              <>
                <select className="select-field" value={pnFormat} onChange={(e) => setPnFormat(e.target.value)}>
                  <option value="n">1</option>
                  <option value="page_n">Page 1</option>
                  <option value="n_of_total">1 of 10</option>
                </select>
                <select className="select-field" value={pnPos} onChange={(e) => setPnPos(e.target.value)}>
                  <option value="bottom-center">Bottom centre</option>
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                  <option value="top-center">Top centre</option>
                </select>
                <input type="number" min={1} className="input-field" value={pnStart} onChange={(e) => setPnStart(Number(e.target.value))} />
                <label className="checkbox-row"><input type="checkbox" checked={pnSkipFirst} onChange={(e) => setPnSkipFirst(e.target.checked)} /><span>Skip first page</span></label>
              </>
            )}

            {tool.id === 'protect-pdf' && (
              <>
                <div className="alert alert-warning" style={{ fontSize: 12 }}>A lost password cannot be recovered. Permissions are not enforced by every reader.</div>
                <input type="password" className="input-field" placeholder="Password" value={protectPw} onChange={(e) => setProtectPw(e.target.value)} />
                <input type="password" className="input-field" placeholder="Confirm password" value={protectConfirm} onChange={(e) => setProtectConfirm(e.target.value)} />
                <label className="checkbox-row"><input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} /><span>Allow printing</span></label>
                <label className="checkbox-row"><input type="checkbox" checked={allowModify} onChange={(e) => setAllowModify(e.target.checked)} /><span>Allow modifying</span></label>
                <label className="checkbox-row"><input type="checkbox" checked={allowExtract} onChange={(e) => setAllowExtract(e.target.checked)} /><span>Allow copying/extracting</span></label>
              </>
            )}

            {tool.id === 'unlock-pdf' && (
              <>
                <input type="password" className="input-field" placeholder="Correct PDF password" value={unlockPw} onChange={(e) => setUnlockPw(e.target.value)} />
                <label className="checkbox-row"><input type="checkbox" checked={unlockAuth} onChange={(e) => setUnlockAuth(e.target.checked)} /><span>I am authorised to unlock this file.</span></label>
              </>
            )}

            {busy ? (
              <div className="progress-box">
                <div className="progress-head"><span>{progress.message}</span><span>{progress.percent}%</span></div>
                <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.max(4, progress.percent)}%` }} /></div>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => abortRef.current?.abort()}><XCircle size={14} /> Cancel</button>
              </div>
            ) : (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={runAction}>
                <Play size={16} /> Apply {tool.name}
              </button>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
