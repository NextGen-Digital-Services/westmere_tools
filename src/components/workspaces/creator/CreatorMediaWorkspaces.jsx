import { useState, useRef, useEffect } from 'react';
import { Upload, Download, Play, Square, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { runFfmpegJob, cancelFfmpeg, getMediaFileLimit } from '../../../engines/creator/ffmpegClient';
import { cuesToSrt, cuesToVtt, splitCue, mergeCues } from '../../../engines/creator/creatorHelpers';
import { buildZipBlob } from '../../../engines/pdf/pdfUtils';
import { PLATFORMS } from '../../../config/platforms';
import { downloadBlob, formatBytes } from '../../../utils/format';

function MediaProgressBar({ busy, status, progress, onCancel }) {
  if (!busy && !status) return null;
  return (
    <div className="alert alert-info" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span>{status || 'Working…'}</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>{progress}%</span>
      </div>
      {busy && (
        <>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.max(3, progress)}%` }} /></div>
          <button type="button" className="btn btn-danger btn-sm" style={{ alignSelf: 'start' }} onClick={onCancel}>
            <Square size={14} /> Cancel
          </button>
        </>
      )}
    </div>
  );
}

// 1. Video Compressor (MP4 H.264/AAC, keep original if not smaller)
export function VideoCompressorWorkspace() {
  const [file, setFile] = useState(null);
  const [inUrl, setInUrl] = useState('');
  const [outUrl, setOutUrl] = useState('');
  const [outSize, setOutSize] = useState(0);
  const [keptOriginal, setKeptOriginal] = useState(false);
  const [crf, setCrf] = useState(28);
  const [height, setHeight] = useState('orig');
  const [targetMb, setTargetMb] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const urlsRef = useRef([]);

  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const pick = (f) => {
    if (!f) return;
    setFile(f);
    setOutUrl('');
    setKeptOriginal(false);
    setError('');
    const u = URL.createObjectURL(f);
    urlsRef.current.push(u);
    setInUrl(u);
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setOutUrl('');
    setKeptOriginal(false);
    setProgress(0);
    try {
      const res = await runFfmpegJob({
        inputFile: file,
        outputExt: 'mp4',
        onProgress: setProgress,
        onStatus: setStatus,
        argsBuilder: ({ input, output, probe }) => {
          const args = ['-i', input];
          if (height !== 'orig') args.push('-vf', `scale=-2:${height}`);
          const targetBytes = Number(targetMb) * 1024 * 1024;
          if (targetBytes > 0 && probe.duration > 0) {
            const totalKbps = Math.max(150, Math.round((targetBytes * 8) / probe.duration / 1000) - 96);
            args.push('-c:v', 'libx264', '-b:v', `${totalKbps}k`, '-preset', 'veryfast');
          } else {
            args.push('-c:v', 'libx264', '-crf', String(crf), '-preset', 'veryfast');
          }
          args.push('-movflags', '+faststart');
          if (probe.hasAudio) args.push('-c:a', 'aac', '-b:a', '96k');
          args.push(output);
          return args;
        },
      });
      if (res.size >= file.size) {
        setOutUrl(inUrl);
        setOutSize(file.size);
        setKeptOriginal(true);
        setStatus('Compressed output was not smaller — kept original file.');
      } else {
        const u = URL.createObjectURL(res.blob);
        urlsRef.current.push(u);
        setOutUrl(u);
        setOutSize(res.size);
        setStatus(`Done — saved ${Math.round(((file.size - res.size) / file.size) * 100)}%`);
      }
    } catch (err) {
      setError(err?.message || 'Compression failed.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="control-hint">Limit: {getMediaFileLimit().label}. Target size is approximate.</div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <MediaProgressBar busy={busy} status={status} progress={progress} onCancel={() => { cancelFfmpeg(); setBusy(false); setStatus('Cancelled.'); }} />
        {inUrl && <video controls src={inUrl} style={{ width: '100%', maxHeight: 260, borderRadius: 8, background: '#000' }} />}
        {outUrl && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stats-strip" style={{ borderTop: 0 }}>
              <div className="stat-item"><span className="stat-label">Original</span><span className="stat-val">{formatBytes(file.size)}</span></div>
              <div className="stat-item"><span className="stat-label">Output</span><span className="stat-val good">{formatBytes(outSize)}</span></div>
            </div>
            {keptOriginal && <div className="alert alert-warning">Output was not smaller than the original, so the original is kept.</div>}
            <video controls src={outUrl} style={{ width: '100%', maxHeight: 260, borderRadius: 8, background: '#000' }} />
            <a href={outUrl} download={`compressed-${file.name.replace(/\.[^.]+$/, '')}.mp4`} className="btn btn-secondary btn-sm" style={{ alignSelf: 'start' }}><Download size={14} /> Download MP4</a>
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="video/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose Video</button>
        <label className="control-label">Quality preset (CRF {crf})</label>
        <input type="range" min="20" max="38" value={crf} onChange={(e) => setCrf(Number(e.target.value))} />
        <select className="select-field" value={height} onChange={(e) => setHeight(e.target.value)}>
          <option value="orig">Original resolution</option>
          <option value="1080">1080p</option>
          <option value="720">720p</option>
          <option value="480">480p</option>
        </select>
        <input type="number" min="0" step="0.5" className="input-field" placeholder="Optional target MB (approx.)" value={targetMb} onChange={(e) => setTargetMb(e.target.value)} />
        <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} onClick={run}><Play size={15} /> Compress Video</button>
      </aside>
    </div>
  );
}

// 2. Video to GIF (two-pass palette)
export function VideoToGifWorkspace() {
  const [file, setFile] = useState(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(5);
  const [fps, setFps] = useState(10);
  const [width, setWidth] = useState(480);
  const [loop, setLoop] = useState(0);
  const [outUrl, setOutUrl] = useState('');
  const [outSize, setOutSize] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const clipLen = Math.max(0, Number(end) - Number(start));
  const warnLong = clipLen > PLATFORMS.mediaLimits.gifWarnSeconds;

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setOutUrl('');
    try {
      const res = await runFfmpegJob({
        inputFile: file,
        outputExt: 'gif',
        onProgress: setProgress,
        onStatus: setStatus,
        argsBuilder: ({ input, output }) => [
          '-ss', String(Math.max(0, Number(start))),
          '-t', String(Math.max(0.5, clipLen)),
          '-i', input,
          '-vf', `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
          '-loop', String(loop),
          output,
        ],
      });
      setOutUrl(URL.createObjectURL(res.blob));
      setOutSize(res.size);
      setStatus(`Done — ${formatBytes(res.size)}`);
    } catch (err) {
      setError(err?.message || 'GIF conversion failed.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {warnLong && (
          <div className="alert alert-warning"><AlertTriangle size={16} /> <span>Clips longer than 15s produce very large GIFs and may run slowly.</span></div>
        )}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <MediaProgressBar busy={busy} status={status} progress={progress} onCancel={() => { cancelFfmpeg(); setBusy(false); setStatus('Cancelled.'); }} />
        {outUrl ? (
          <>
            <img src={outUrl} alt="Converted GIF" style={{ maxWidth: '100%', borderRadius: 8 }} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="badge">{formatBytes(outSize)}</span>
              <a href={outUrl} download="clip.gif" className="btn btn-secondary btn-sm"><Download size={14} /> Download GIF</a>
            </div>
          </>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{file ? `Ready: ${file.name}` : 'Upload a video to convert to GIF with two-pass palette.'}</p>
        )}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="video/*" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose Video</button>
        <div className="control-row-2">
          <input type="number" min="0" step="0.5" className="input-field" value={start} onChange={(e) => setStart(Number(e.target.value))} placeholder="Start (s)" />
          <input type="number" min="0.5" step="0.5" className="input-field" value={end} onChange={(e) => setEnd(Number(e.target.value))} placeholder="End (s)" />
        </div>
        <label className="control-label">FPS ({fps})</label>
        <input type="range" min="4" max="24" value={fps} onChange={(e) => setFps(Number(e.target.value))} />
        <label className="control-label">Width ({width}px)</label>
        <input type="range" min="160" max="800" step="40" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
        <select className="select-field" value={loop} onChange={(e) => setLoop(Number(e.target.value))}>
          <option value={0}>Loop forever</option>
          <option value={-1}>Play once</option>
        </select>
        <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} onClick={run}><Play size={15} /> Create GIF</button>
      </aside>
    </div>
  );
}

// 3. GIF Compressor
export function GifCompressorWorkspace() {
  const [file, setFile] = useState(null);
  const [colors, setColors] = useState(64);
  const [fps, setFps] = useState(12);
  const [scalePct, setScalePct] = useState(75);
  const [outUrl, setOutUrl] = useState('');
  const [outSize, setOutSize] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const s = Math.max(0.2, scalePct / 100);
      const res = await runFfmpegJob({
        inputFile: file,
        outputExt: 'gif',
        onProgress: setProgress,
        onStatus: setStatus,
        argsBuilder: ({ input, output }) => [
          '-i', input,
          '-vf', `fps=${fps},scale=iw*${s}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=${colors}:reserve_transparent=on[p];[s1][p]paletteuse=alpha_threshold=128`,
          output,
        ],
      });
      setOutUrl(URL.createObjectURL(res.blob));
      setOutSize(res.size);
      setStatus(`Done — ${formatBytes(file.size)} → ${formatBytes(res.size)}`);
    } catch (err) {
      setError(err?.message || 'GIF compression failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <MediaProgressBar busy={busy} status={status} progress={progress} onCancel={() => { cancelFfmpeg(); setBusy(false); setStatus('Cancelled.'); }} />
        {outUrl ? (
          <>
            <img src={outUrl} alt="Compressed GIF" style={{ maxWidth: '100%', borderRadius: 8 }} />
            <a href={outUrl} download="compressed.gif" className="btn btn-secondary btn-sm" style={{ alignSelf: 'start' }}><Download size={14} /> Download ({formatBytes(outSize)})</a>
          </>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{file ? `Ready: ${file.name} (${formatBytes(file.size)})` : 'Upload an animated GIF.'}</p>
        )}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="image/gif,.gif" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose GIF</button>
        <label className="control-label">Colours ({colors})</label>
        <input type="range" min="16" max="256" step="16" value={colors} onChange={(e) => setColors(Number(e.target.value))} />
        <label className="control-label">FPS ({fps})</label>
        <input type="range" min="4" max="25" value={fps} onChange={(e) => setFps(Number(e.target.value))} />
        <label className="control-label">Scale ({scalePct}%)</label>
        <input type="range" min="25" max="100" step="5" value={scalePct} onChange={(e) => setScalePct(Number(e.target.value))} />
        <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} onClick={run}><Play size={15} /> Compress GIF</button>
      </aside>
    </div>
  );
}

// 4. Audio Converter (MP3, WAV, AAC batch + ZIP)
export function AudioConverterWorkspace() {
  const [files, setFiles] = useState([]);
  const [format, setFormat] = useState('mp3');
  const [bitrate, setBitrate] = useState('128k');
  const [sampleRate, setSampleRate] = useState('44100');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const run = async () => {
    if (!files.length) return;
    setBusy(true);
    setError('');
    const out = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setStatus(`Converting ${i + 1}/${files.length}: ${files[i].name}`);
        const res = await runFfmpegJob({
          inputFile: files[i],
          outputExt: format === 'aac' ? 'm4a' : format,
          onProgress: setProgress,
          argsBuilder: ({ input, output }) => {
            const args = ['-i', input, '-ar', sampleRate];
            if (format === 'mp3') args.push('-c:a', 'libmp3lame', '-b:a', bitrate);
            else if (format === 'aac') args.push('-c:a', 'aac', '-b:a', bitrate);
            else args.push('-c:a', 'pcm_s16le');
            args.push(output);
            return args;
          },
        });
        out.push({ name: `${files[i].name.replace(/\.[^.]+$/, '')}.${format === 'aac' ? 'm4a' : format}`, blob: res.blob });
      }
      setResults(out);
      setStatus(`Converted ${out.length} file(s).`);
    } catch (err) {
      setError(err?.message || 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  const downloadZip = async () => {
    const entries = await Promise.all(results.map(async (r) => ({ name: r.name, bytes: new Uint8Array(await r.blob.arrayBuffer()) })));
    downloadBlob(buildZipBlob(entries), 'converted-audio.zip');
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <MediaProgressBar busy={busy} status={status} progress={progress} onCancel={() => { cancelFfmpeg(); setBusy(false); setStatus('Cancelled.'); }} />
        {files.length > 0 && <div style={{ fontSize: 13 }}>{files.length} file(s) queued.</div>}
        {results.map((r, i) => (
          <div key={i} className="batch-item">
            <span className="batch-name">{r.name} ({formatBytes(r.blob.size)})</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadBlob(r.blob, r.name)}><Download size={13} /></button>
          </div>
        ))}
        {results.length > 1 && (
          <button type="button" className="btn btn-primary btn-sm" onClick={downloadZip} style={{ alignSelf: 'start' }}><Download size={14} /> Download ZIP</button>
        )}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="audio/*" multiple className="sr-only" onChange={(e) => { setFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Select Audio Files</button>
        <select className="select-field" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="mp3">MP3</option>
          <option value="wav">WAV (PCM)</option>
          <option value="aac">AAC (.m4a)</option>
        </select>
        {format !== 'wav' && (
          <select className="select-field" value={bitrate} onChange={(e) => setBitrate(e.target.value)}>
            {['96k', '128k', '192k', '256k', '320k'].map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        )}
        <select className="select-field" value={sampleRate} onChange={(e) => setSampleRate(e.target.value)}>
          {['22050', '44100', '48000'].map((sr) => <option key={sr} value={sr}>{sr} Hz</option>)}
        </select>
        <button type="button" className="btn btn-primary btn-block" disabled={!files.length || busy} onClick={run}><Play size={15} /> Convert</button>
      </aside>
    </div>
  );
}

// 5. Audio Trimmer (waveform + handles + typed start/end + fades)
export function AudioTrimmerWorkspace() {
  const [file, setFile] = useState(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(5);
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [outUrl, setOutUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef(null);
  const fileRef = useRef(null);

  const loadAudio = async (f) => {
    if (!f) return;
    setFile(f);
    setOutUrl('');
    setError('');
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      setDuration(buf.duration);
      setStart(0);
      setEnd(Math.min(buf.duration, 10));
      const data = buf.getChannelData(0);
      const c = canvasRef.current;
      if (c) {
        const g = c.getContext('2d');
        g.clearRect(0, 0, c.width, c.height);
        g.fillStyle = '#0B1F3A';
        const step = Math.ceil(data.length / c.width);
        const amp = c.height / 2;
        for (let i = 0; i < c.width; i++) {
          let max = 0;
          for (let j = 0; j < step; j++) {
            const v = Math.abs(data[i * step + j] || 0);
            if (v > max) max = v;
          }
          g.fillRect(i, amp - max * amp, 1, Math.max(1, max * amp * 2));
        }
      }
      await ctx.close();
    } catch {
      setError('Could not decode waveform preview; FFmpeg trimming is still available.');
    }
  };

  const run = async () => {
    if (!file) return;
    const len = Math.max(0.1, Number(end) - Number(start));
    setBusy(true);
    setError('');
    try {
      const res = await runFfmpegJob({
        inputFile: file,
        outputExt: 'wav',
        onProgress: setProgress,
        onStatus: setStatus,
        argsBuilder: ({ input, output }) => {
          const filters = [];
          if (fadeIn > 0) filters.push(`afade=t=in:st=0:d=${fadeIn}`);
          if (fadeOut > 0) filters.push(`afade=t=out:st=${Math.max(0, len - fadeOut)}:d=${fadeOut}`);
          return [
            '-i', input,
            '-ss', String(Math.max(0, Number(start))),
            '-t', String(len),
            ...(filters.length ? ['-af', filters.join(',')] : []),
            output,
          ];
        },
      });
      setOutUrl(URL.createObjectURL(res.blob));
      setStatus(`Trimmed to ${len.toFixed(2)}s (${formatBytes(res.size)})`);
    } catch (err) {
      setError(err?.message || 'Trim failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <canvas ref={canvasRef} width={720} height={120} style={{ width: '100%', height: 120, background: 'var(--bg-subtle)', borderRadius: 8 }} />
        <MediaProgressBar busy={busy} status={status} progress={progress} onCancel={() => { cancelFfmpeg(); setBusy(false); setStatus('Cancelled.'); }} />
        {outUrl && (
          <>
            <audio controls src={outUrl} style={{ width: '100%' }} />
            <a href={outUrl} download="trimmed.wav" className="btn btn-secondary btn-sm" style={{ alignSelf: 'start' }}><Download size={14} /> Download WAV</a>
          </>
        )}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="audio/*" className="sr-only" onChange={(e) => { loadAudio(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose Audio</button>
        <div className="control-row-2">
          <input type="number" min="0" step="0.1" className="input-field" value={start} onChange={(e) => setStart(Number(e.target.value))} placeholder="Start (s)" />
          <input type="number" min="0.1" max={duration || undefined} step="0.1" className="input-field" value={end} onChange={(e) => setEnd(Number(e.target.value))} placeholder="End (s)" />
        </div>
        <div className="control-row-2">
          <input type="number" min="0" step="0.2" className="input-field" value={fadeIn} onChange={(e) => setFadeIn(Number(e.target.value))} placeholder="Fade in (s)" />
          <input type="number" min="0" step="0.2" className="input-field" value={fadeOut} onChange={(e) => setFadeOut(Number(e.target.value))} placeholder="Fade out (s)" />
        </div>
        <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} onClick={run}><Play size={15} /> Trim Audio</button>
      </aside>
    </div>
  );
}

// 6. Video to MP3
export function VideoToMp3Workspace() {
  const [file, setFile] = useState(null);
  const [bitrate, setBitrate] = useState('192k');
  const [outUrl, setOutUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setOutUrl('');
    try {
      const res = await runFfmpegJob({
        inputFile: file,
        outputExt: 'mp3',
        requireAudio: true,
        onProgress: setProgress,
        onStatus: setStatus,
        argsBuilder: ({ input, output }) => ['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', bitrate, output],
      });
      setOutUrl(URL.createObjectURL(res.blob));
      setStatus(`Extracted MP3 (${formatBytes(res.size)})`);
    } catch (err) {
      setError(err?.message || 'Extraction failed.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <MediaProgressBar busy={busy} status={status} progress={progress} onCancel={() => { cancelFfmpeg(); setBusy(false); setStatus('Cancelled.'); }} />
        {outUrl ? (
          <>
            <audio controls src={outUrl} style={{ width: '100%' }} />
            <a href={outUrl} download="extracted.mp3" className="btn btn-secondary btn-sm" style={{ alignSelf: 'start' }}><Download size={14} /> Download MP3</a>
          </>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{file ? `Ready: ${file.name}` : 'Upload a video with an audio track.'}</p>
        )}
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="video/*" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose Video</button>
        <select className="select-field" value={bitrate} onChange={(e) => setBitrate(e.target.value)}>
          {['96k', '128k', '192k', '256k', '320k'].map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} onClick={run}><Play size={15} /> Extract MP3</button>
      </aside>
    </div>
  );
}

// 7. Subtitle Generator (FFmpeg audio extract -> Whisper worker -> editable cues + SRT/VTT)
export function SubtitleGeneratorWorkspace() {
  const [file, setFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [cues, setCues] = useState([
    { start: 0, end: 2.5, text: 'Sample subtitle cue — edit, split, merge, or generate via Whisper.' },
  ]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const workerRef = useRef(null);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const res = await runFfmpegJob({
        inputFile: file,
        outputExt: 'wav',
        requireAudio: true,
        onStatus: setStatus,
        argsBuilder: ({ input, output }) => ['-i', input, '-vn', '-ar', '16000', '-ac', '1', output],
      });
      setStatus('Running Whisper locally…');
      const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      const buf = await ctx.decodeAudioData(await res.blob.arrayBuffer());
      const pcm = buf.getChannelData(0).slice();
      await ctx.close();

      workerRef.current?.terminate();
      const worker = new Worker(new URL('../../../workers/whisperWorker.js', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (e) => {
        const msg = e.data;
        if (msg.type === 'status') setStatus(msg.message);
        else if (msg.type === 'done') {
          const parsed = (msg.chunks || []).map((ch, idx) => ({
            start: ch.timestamp?.[0] ?? idx * 2,
            end: ch.timestamp?.[1] ?? (ch.timestamp?.[0] ?? idx * 2) + 2,
            text: ch.text || '',
          }));
          setCues(parsed.length ? parsed : [{ start: 0, end: 3, text: msg.text || '' }]);
          setStatus('Done — review caption accuracy before publishing.');
          setBusy(false);
        } else if (msg.type === 'error') {
          setError(msg.message);
          setBusy(false);
        }
      };
      worker.postMessage({ type: 'transcribe', modelId: 'Xenova/whisper-tiny.en', audioData: pcm, language: 'english' }, [pcm.buffer]);
    } catch (err) {
      setError(err?.message || 'Subtitle generation failed.');
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="alert alert-warning" style={{ fontSize: 12.5 }}>Transcription accuracy varies with noise and accents. Always review captions before publishing.</div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {status && <div className="alert alert-info">{status}</div>}
        {videoUrl && <video controls src={videoUrl} style={{ width: '100%', maxHeight: 240, borderRadius: 8, background: '#000' }} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {cues.map((c, idx) => (
            <div key={idx} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', padding: 8, border: '1px solid var(--border)', borderRadius: 8 }}>
              <input type="number" step="0.1" className="input-field" style={{ width: 80 }} value={c.start} onChange={(e) => setCues((prev) => prev.map((x, i) => (i === idx ? { ...x, start: Number(e.target.value) } : x)))} />
              <input type="number" step="0.1" className="input-field" style={{ width: 80 }} value={c.end} onChange={(e) => setCues((prev) => prev.map((x, i) => (i === idx ? { ...x, end: Number(e.target.value) } : x)))} />
              <input className="input-field" style={{ flex: 1, minWidth: 160 }} value={c.text} onChange={(e) => setCues((prev) => prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x)))} />
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCues((prev) => splitCue(prev, idx))}>Split</button>
              {idx < cues.length - 1 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCues((prev) => mergeCues(prev, idx))}>Merge</button>}
              <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => setCues((prev) => prev.filter((_, i) => i !== idx))} aria-label="Delete cue"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCues((prev) => [...prev, { start: (prev.at(-1)?.end || 0), end: (prev.at(-1)?.end || 0) + 2, text: '' }])}><Plus size={14} /> Add cue</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([cuesToSrt(cues)], { type: 'text/plain' }), 'subtitles.srt')}><Download size={14} /> Export SRT</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([cuesToVtt(cues)], { type: 'text/vtt' }), 'subtitles.vtt')}><Download size={14} /> Export VTT</button>
        </div>
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="video/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setVideoUrl(URL.createObjectURL(f)); } e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose Video</button>
        <button type="button" className="btn btn-primary btn-block" disabled={!file || busy} onClick={run}><Play size={15} /> {busy ? 'Processing…' : 'Generate Subtitles'}</button>
      </aside>
    </div>
  );
}
