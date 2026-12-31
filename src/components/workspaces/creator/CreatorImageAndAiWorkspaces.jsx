import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Download, ExternalLink, Play, Copy, Check, KeyRound } from 'lucide-react';
import { PLATFORMS } from '../../../config/platforms';
import {
  parseYouTubeVideoId,
  getYouTubeThumbnailCandidates,
  isPlaceholderThumbnailSize,
  analyzeYouTubeTags,
  computeGridCells,
} from '../../../engines/creator/creatorHelpers';
import { generateText, getActiveAiConfig } from '../../../services/ai';
import { buildZipBlob } from '../../../engines/pdf/pdfUtils';
import { downloadBlob, formatBytes } from '../../../utils/format';

// 1. YouTube Thumbnail Resizer (1280×720, safe-area timestamp preview, <2MB target)
export function YtThumbnailResizerWorkspace() {
  const [imgUrl, setImgUrl] = useState('');
  const [fit, setFit] = useState('crop');
  const [bgColor, setBgColor] = useState('#0B1F3A');
  const [showSafe, setShowSafe] = useState(true);
  const [outSize, setOutSize] = useState(0);
  const fileRef = useRef(null);
  const cfg = PLATFORMS.youtube.thumbnail;

  const exportThumb = async () => {
    if (!imgUrl) return;
    const img = new Image();
    await new Promise((r) => { img.onload = r; img.src = imgUrl; });
    const c = document.createElement('canvas');
    c.width = cfg.width;
    c.height = cfg.height;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, c.width, c.height);

    const scale =
      fit === 'crop'
        ? Math.max(c.width / img.width, c.height / img.height)
        : Math.min(c.width / img.width, c.height / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);

    let q = 0.92;
    let blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    while (blob.size > cfg.defaultTargetBytes && q > 0.4) {
      q -= 0.08;
      blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    }
    setOutSize(blob.size);
    downloadBlob(blob, 'youtube-thumbnail-1280x720.jpg');
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16 }}>
        <div style={{ position: 'relative', aspectRatio: '16 / 9', background: bgColor, borderRadius: 8, overflow: 'hidden' }}>
          {imgUrl && (
            <img src={imgUrl} alt="Thumbnail preview" style={{ width: '100%', height: '100%', objectFit: fit === 'crop' ? 'cover' : 'contain' }} />
          )}
          {showSafe && (
            <div style={{ position: 'absolute', right: 12, bottom: 12, background: 'rgba(0,0,0,0.82)', color: '#fff', fontSize: 12, fontWeight: 700, padding: '3px 7px', borderRadius: 4 }}>
              12:34 (Timestamp area)
            </div>
          )}
        </div>
        {outSize > 0 && <p style={{ fontSize: 12.5, marginTop: 8 }}>Exported: {formatBytes(outSize)} (target ≤ 2 MB)</p>}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setImgUrl(URL.createObjectURL(f)); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Upload Image</button>
        <div className="segmented">
          <button type="button" className={fit === 'crop' ? 'active' : ''} onClick={() => setFit('crop')}>Crop (fill)</button>
          <button type="button" className={fit === 'pad' ? 'active' : ''} onClick={() => setFit('pad')}>Pad (fit)</button>
        </div>
        <input type="color" className="color-swatch-input" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
        <label style={{ display: 'flex', gap: 8, fontSize: 13 }}><input type="checkbox" checked={showSafe} onChange={(e) => setShowSafe(e.target.checked)} /> Show timestamp safe area</label>
        <button type="button" className="btn btn-primary btn-block" disabled={!imgUrl} onClick={exportThumb}><Download size={15} /> Export 1280×720 JPG</button>
      </aside>
    </div>
  );
}

// 2. YouTube Thumbnail Downloader (detects real sizes vs 120×90 placeholder)
export function YtThumbnailDownloaderWorkspace() {
  const [url, setUrl] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    const id = parseYouTubeVideoId(url);
    if (!id) {
      setItems([]);
      setError('Invalid YouTube URL. Supported: watch, youtu.be, Shorts, embed, and live URLs.');
      return;
    }
    setItems(getYouTubeThumbnailCandidates(id));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="alert alert-info" style={{ fontSize: 13 }}>Ensure you own or have permission to reuse any thumbnail you download. Public videos only.</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input className="input-field" style={{ flex: 1, minWidth: 220 }} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/..." />
        <button type="button" className="btn btn-primary" onClick={load}><Play size={15} /> Fetch Sizes</button>
      </div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
        {items.map((it) => (
          <ThumbnailCandidateCard key={it.id} item={it} />
        ))}
      </div>
    </div>
  );
}

function ThumbnailCandidateCard({ item }) {
  const [real, setReal] = useState({ checked: false, exists: true, w: 0, h: 0 });
  return (
    <div className="stage-card" style={{ overflow: 'hidden', display: real.checked && !real.exists ? 'none' : 'flex', flexDirection: 'column' }}>
      <img
        src={item.url}
        alt={item.label}
        style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover' }}
        onLoad={(e) => {
          const w = e.currentTarget.naturalWidth;
          const h = e.currentTarget.naturalHeight;
          setReal({ checked: true, exists: !isPlaceholderThumbnailSize(w, h), w, h });
        }}
        onError={() => setReal({ checked: true, exists: false, w: 0, h: 0 })}
      />
      <div style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{item.label}</div>
          {real.w > 0 && <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Actual: {real.w}×{real.h}px</div>}
        </div>
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><ExternalLink size={13} /> Open</a>
      </div>
    </div>
  );
}

// 3. Instagram Grid Maker (3:4 current grid preview + numbered posting order + ZIP)
export function IgGridMakerWorkspace() {
  const [imgUrl, setImgUrl] = useState('');
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [ratioId, setRatioId] = useState(PLATFORMS.instagram.grid.currentRatio);
  const fileRef = useRef(null);

  const cells = computeGridCells(rows, cols);
  const ratio = PLATFORMS.instagram.grid.ratios.find((r) => r.id === ratioId) || PLATFORMS.instagram.grid.ratios[0];

  const exportZip = async () => {
    if (!imgUrl) return;
    const img = new Image();
    await new Promise((r) => { img.onload = r; img.src = imgUrl; });
    const tileW = Math.min(1080, Math.round(img.width / cols));
    const tileH = Math.round(tileW * (ratio.height / ratio.width));
    const totalW = tileW * cols;
    const totalH = tileH * rows;
    const master = document.createElement('canvas');
    master.width = totalW;
    master.height = totalH;
    const mctx = master.getContext('2d');
    const sc = Math.max(totalW / img.width, totalH / img.height);
    mctx.drawImage(img, (totalW - img.width * sc) / 2, (totalH - img.height * sc) / 2, img.width * sc, img.height * sc);

    const entries = [];
    for (const cell of cells) {
      const tc = document.createElement('canvas');
      tc.width = tileW;
      tc.height = tileH;
      tc.getContext('2d').drawImage(master, cell.col * tileW, cell.row * tileH, tileW, tileH, 0, 0, tileW, tileH);
      const blob = await new Promise((r) => tc.toBlob(r, 'image/jpeg', 0.92));
      entries.push({ name: cell.filename, bytes: new Uint8Array(await blob.arrayBuffer()) });
    }
    downloadBlob(buildZipBlob(entries), `instagram-grid-${rows}x${cols}.zip`);
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 4, maxWidth: 420, margin: '0 auto' }}>
          {cells.map((cell) => (
            <div
              key={cell.gridIndex}
              style={{
                position: 'relative',
                aspectRatio: `${ratio.width} / ${ratio.height}`,
                background: '#0B1F3A',
                color: '#F5F1E8',
                overflow: 'hidden',
                borderRadius: 4,
              }}
            >
              {imgUrl && (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    backgroundImage: `url(${imgUrl})`,
                    backgroundSize: `${cols * 100}% ${rows * 100}%`,
                    backgroundPosition: `${cols > 1 ? (cell.col / (cols - 1)) * 100 : 0}% ${rows > 1 ? (cell.row / (rows - 1)) * 100 : 0}%`,
                  }}
                />
              )}
              <span style={{ position: 'absolute', left: 4, top: 4, background: 'rgba(0,0,0,0.75)', color: '#fff', fontSize: 11, fontWeight: 700, padding: '1px 5px', borderRadius: 4 }}>
                Post #{cell.postOrder}
              </span>
            </div>
          ))}
        </div>
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setImgUrl(URL.createObjectURL(f)); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Upload Image</button>
        <div className="control-row-2">
          <div className="control-group"><label className="control-label">Rows</label><input type="number" min="1" max="5" className="input-field" value={rows} onChange={(e) => setRows(Math.max(1, Math.min(5, Number(e.target.value))))} /></div>
          <div className="control-group"><label className="control-label">Cols</label><input type="number" min="1" max="5" className="input-field" value={cols} onChange={(e) => setCols(Math.max(1, Math.min(5, Number(e.target.value))))} /></div>
        </div>
        <select className="select-field" value={ratioId} onChange={(e) => setRatioId(e.target.value)}>
          {PLATFORMS.instagram.grid.ratios.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <button type="button" className="btn btn-primary btn-block" disabled={!imgUrl} onClick={exportZip}><Download size={15} /> Download {rows * cols}-Tile ZIP</button>
      </aside>
    </div>
  );
}

// 4. Creator AI Copy Tools (Instagram Bio, YouTube Tags, Thumbnail Text)
export function CreatorAiWorkspace({ tool }) {
  const cfg = getActiveAiConfig();
  const [input, setInput] = useState('');
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(-1);

  const run = async () => {
    setError('');
    if (!cfg.hasKey) {
      setError('No API key configured. Open API Key Settings first.');
      return;
    }
    setBusy(true);
    try {
      const promptMap = {
        'instagram-bio-generator': `Write 5 concise Instagram bio options (STRICTLY under ${PLATFORMS.instagram.bio.maxChars} characters each). One per line, no numbering. Never claim reach or trending metrics. Topic: ${input}`,
        'youtube-tags-generator': `Return comma-separated YouTube video tags (total under ${PLATFORMS.youtube.tags.maxTotalChars} characters). Never claim search volume or rankings. Topic: ${input}`,
        'thumbnail-text-generator': `Write 8 punchy YouTube thumbnail text hooks (2–5 words each, under ${PLATFORMS.youtube.thumbnailText.recommendedMaxChars} characters). One per line. Video: ${input}`,
      };
      const res = await generateText({ prompt: promptMap[tool.id] || input });
      if (tool.id === 'youtube-tags-generator') {
        const parsed = analyzeYouTubeTags(res.text.split(/[,\n]+/), PLATFORMS.youtube.tags.maxTotalChars);
        setItems(parsed.tags);
      } else {
        setItems(res.text.split(/\r?\n/).map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean));
      }
    } catch (err) {
      setError(err?.message || 'Generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const tagStats = tool.id === 'youtube-tags-generator' ? analyzeYouTubeTags(items, PLATFORMS.youtube.tags.maxTotalChars) : null;

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {!cfg.hasKey && (
          <div className="alert alert-warning" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span><KeyRound size={15} /> No API key configured.</span>
            <Link to="/settings/api-keys" className="btn btn-primary btn-sm">Open API Key Settings</Link>
          </div>
        )}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {tagStats && items.length > 0 && (
          <div className={`alert ${tagStats.overLimit ? 'alert-danger' : 'alert-success'}`}>
            <span>{tagStats.totalChars} / {tagStats.maxChars} chars ({tagStats.duplicatesRemoved} duplicates removed)</span>
          </div>
        )}
        {items.map((it, i) => {
          const charLen = Array.from(it).length;
          const overBio = tool.id === 'instagram-bio-generator' && charLen > PLATFORMS.instagram.bio.maxChars;
          return (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: 10, border: '1px solid var(--border)', borderRadius: 8 }}>
              <div>
                <div style={{ fontSize: 13.5 }}>{it}</div>
                <span className={`badge ${overBio ? 'badge-danger' : ''}`} style={{ marginTop: 4 }}>{charLen} chars</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(it).catch(() => {});
                  setCopiedIdx(i);
                  setTimeout(() => setCopiedIdx(-1), 1200);
                }}
              >
                {copiedIdx === i ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          );
        })}
        {items.length > 1 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ alignSelf: 'start' }}
            onClick={() => navigator.clipboard.writeText(tool.id === 'youtube-tags-generator' ? items.join(', ') : items.join('\n')).catch(() => {})}
          >
            <Copy size={13} /> Copy all
          </button>
        )}
      </div>
      <aside className="controls-panel">
        <textarea className="textarea-field" value={input} onChange={(e) => setInput(e.target.value)} placeholder={`Describe your topic for ${tool.name}…`} />
        <button type="button" className="btn btn-primary btn-block" disabled={busy || !input.trim()} onClick={run}><Play size={15} /> {busy ? 'Generating…' : 'Generate'}</button>
        <span className="control-hint">Never claims trending, search volume, or ranking data.</span>
      </aside>
    </div>
  );
}
