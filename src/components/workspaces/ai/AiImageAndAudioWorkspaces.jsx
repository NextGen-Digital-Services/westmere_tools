import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Download, Play, Mic, Square, Volume2, Upload, KeyRound, AlertTriangle } from 'lucide-react';
import { generateImage, getActiveAiConfig } from '../../../services/ai';
import { chunksToSrt, encodeFloat32ToWav, KOKORO_VOICES } from '../../../engines/ai/audioUtils';
import { downloadBlob } from '../../../utils/format';

// 1. AI Image Generator
export function AiImageWorkspace() {
  const cfg = getActiveAiConfig();
  const [prompt, setPrompt] = useState('Minimal architectural studio desk in warm morning sunlight, editorial photography');
  const [size, setSize] = useState('1024x1024');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [images, setImages] = useState([]);

  const handleGenerate = async () => {
    setError('');
    if (!cfg.hasKey) {
      setError('Add an API key with image generation access in API Key Settings.');
      return;
    }
    setBusy(true);
    try {
      const res = await generateImage({ prompt, size });
      setImages((prev) => [{ dataUrl: res.dataUrl, prompt, at: new Date().toISOString() }, ...prev].slice(0, 8));
    } catch (err) {
      setError(err?.message || 'Image generation failed. Verify your key has access to the selected image model.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {!cfg.hasKey && (
          <div className="alert alert-warning" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span><KeyRound size={15} /> No API key configured.</span>
            <Link to="/settings/api-keys" className="btn btn-primary btn-sm">Open API Key Settings</Link>
          </div>
        )}
        {error && <div className="alert alert-danger" role="alert"><AlertTriangle size={16} /> <span>{error}</span></div>}
        {images.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Generated images will appear here with download controls.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            {images.map((img, i) => (
              <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                <img src={img.dataUrl} alt={img.prompt} style={{ width: '100%', display: 'block' }} />
                <div style={{ padding: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{img.prompt}</span>
                  <a href={img.dataUrl} download={`westmere-ai-${i + 1}.png`} className="btn btn-secondary btn-sm"><Download size={13} /></a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <textarea className="textarea-field" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the image…" />
        <select className="select-field" value={size} onChange={(e) => setSize(e.target.value)}>
          <option value="1024x1024">Square (1024×1024 / 1:1)</option>
          <option value="1792x1024">Landscape (1792×1024 / 16:9)</option>
          <option value="1024x1792">Portrait (1024×1792 / 9:16)</option>
        </select>
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={handleGenerate}>
          <Play size={15} /> {busy ? 'Generating…' : 'Generate Image'}
        </button>
      </aside>
    </div>
  );
}

// 2. AI Background Generator (keeps original product pixels untouched!)
export function AiBackgroundWorkspace() {
  const [productUrl, setProductUrl] = useState('');
  const [cutoutUrl, setCutoutUrl] = useState('');
  const [bgUrl, setBgUrl] = useState('');
  const [bgPrompt, setBgPrompt] = useState('Clean warm limestone tabletop with soft natural side lighting, minimalist studio backdrop');
  const [scale, setScale] = useState(0.75);
  const [offsetY, setOffsetY] = useState(0);
  const [shadow, setShadow] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const canvasRef = useRef(null);

  const handleProductFile = async (f) => {
    if (!f) return;
    setError('');
    setProductUrl(URL.createObjectURL(f));
    setBusy('Removing background on-device…');
    try {
      const { removeBackground } = await import('@imgly/background-removal');
      const blob = await removeBackground(f);
      setCutoutUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(`Background removal failed: ${err?.message || 'error'}`);
    } finally {
      setBusy('');
    }
  };

  const handleGenerateBg = async () => {
    setError('');
    setBusy('Generating backdrop…');
    try {
      const res = await generateImage({ prompt: bgPrompt, size: '1024x1024' });
      setBgUrl(res.dataUrl);
    } catch (err) {
      setError(err?.message || 'Backdrop generation failed.');
    } finally {
      setBusy('');
    }
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const drawProduct = () => {
      const fgSrc = cutoutUrl || productUrl;
      if (!fgSrc) return;
      const img = new Image();
      img.onload = () => {
        const fit = Math.min((c.width * scale) / img.width, (c.height * scale) / img.height);
        const w = img.width * fit;
        const h = img.height * fit;
        const x = (c.width - w) / 2;
        const y = (c.height - h) / 2 + offsetY;
        ctx.save();
        if (shadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.32)';
          ctx.shadowBlur = 24;
          ctx.shadowOffsetY = 12;
        }
        ctx.drawImage(img, x, y, w, h);
        ctx.restore();
      };
      img.src = fgSrc;
    };

    if (bgUrl) {
      const bg = new Image();
      bg.onload = () => {
        ctx.drawImage(bg, 0, 0, c.width, c.height);
        drawProduct();
      };
      bg.src = bgUrl;
    } else {
      ctx.fillStyle = '#F5F1E8';
      ctx.fillRect(0, 0, c.width, c.height);
      drawProduct();
    }
  }, [bgUrl, cutoutUrl, productUrl, scale, offsetY, shadow]);

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, textAlign: 'center' }}>
        {error && <div className="alert alert-danger" style={{ marginBottom: 12, textAlign: 'left' }}>{error}</div>}
        <canvas ref={canvasRef} width={768} height={768} style={{ width: '100%', maxWidth: 520, borderRadius: 8, border: '1px solid var(--border)' }} />
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>Original cut-out product pixels are composited untouched on top of the generated backdrop.</p>
      </div>
      <aside className="controls-panel">
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { handleProductFile(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-block" disabled={Boolean(busy)} onClick={() => fileRef.current?.click()}>
          <Upload size={15} /> Upload product &amp; remove BG
        </button>
        <textarea className="textarea-field" value={bgPrompt} onChange={(e) => setBgPrompt(e.target.value)} placeholder="Describe new backdrop…" />
        <button type="button" className="btn btn-primary btn-block" disabled={Boolean(busy)} onClick={handleGenerateBg}>
          <Play size={15} /> {busy || 'Generate Backdrop'}
        </button>
        <label className="control-label">Product scale ({Math.round(scale * 100)}%)</label>
        <input type="range" min="0.25" max="1.1" step="0.05" value={scale} onChange={(e) => setScale(Number(e.target.value))} />
        <label className="control-label">Vertical offset ({offsetY}px)</label>
        <input type="range" min="-200" max="200" step="4" value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} />
        <label style={{ display: 'flex', gap: 8, fontSize: 13 }}><input type="checkbox" checked={shadow} onChange={(e) => setShadow(e.target.checked)} /> Drop shadow</label>
        <button type="button" className="btn btn-secondary btn-block" onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, 'product-composite.png'))}>
          <Download size={15} /> Download Composite PNG
        </button>
      </aside>
    </div>
  );
}

// 3. Voice to Text (Whisper in Web Worker via @huggingface/transformers)
export function WhisperWorkspace() {
  const [modelId, setModelId] = useState('Xenova/whisper-tiny.en');
  const [language, setLanguage] = useState('english');
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [text, setText] = useState('');
  const [chunks, setChunks] = useState([]);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const workerRef = useRef(null);
  const recorderRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => () => workerRef.current?.terminate(), []);

  const decodeAndTranscribe = async (audioBlob) => {
    setError('');
    setStatus('Decoding audio…');
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      const buf = await ctx.decodeAudioData(await audioBlob.arrayBuffer());
      const pcm = buf.getChannelData(0).slice();
      await ctx.close();

      workerRef.current?.terminate();
      const worker = new Worker(new URL('../../../workers/whisperWorker.js', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (e) => {
        const msg = e.data;
        if (msg.type === 'status') setStatus(msg.message);
        else if (msg.type === 'progress') setProgress(msg.percent);
        else if (msg.type === 'done') {
          setText(msg.text);
          setChunks(msg.chunks || []);
          setStatus('Done (100% local)');
          setProgress(100);
        } else if (msg.type === 'error') {
          setError(msg.message);
          setStatus('');
        }
      };
      worker.postMessage({ type: 'transcribe', modelId, audioData: pcm, language }, [pcm.buffer]);
    } catch (err) {
      setError(`Could not decode audio: ${err?.message || 'unsupported format'}`);
      setStatus('');
    }
  };

  const toggleMic = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const parts = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        decodeAndTranscribe(new Blob(parts, { type: 'audio/webm' }));
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
    } catch (err) {
      setError(`Microphone error: ${err?.message || 'Permission denied or no microphone found.'}`);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {status && (
          <div className="alert alert-info">
            <span>{status} {progress > 0 && progress < 100 ? `(${progress}%)` : ''}</span>
          </div>
        )}
        <textarea className="textarea-field" style={{ minHeight: 220 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Transcript will appear here…" />
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!text} onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), 'transcript.txt')}><Download size={14} /> TXT</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!chunks.length} onClick={() => downloadBlob(new Blob([chunksToSrt(chunks)], { type: 'text/plain' }), 'transcript.srt')}><Download size={14} /> SRT</button>
        </div>
      </div>
      <aside className="controls-panel">
        <select className="select-field" value={modelId} onChange={(e) => setModelId(e.target.value)}>
          <option value="Xenova/whisper-tiny.en">Whisper Tiny EN (~40 MB)</option>
          <option value="Xenova/whisper-tiny">Whisper Tiny Multilingual (~40 MB)</option>
          <option value="Xenova/whisper-base">Whisper Base Multilingual (~75 MB)</option>
        </select>
        <select className="select-field" value={language} onChange={(e) => setLanguage(e.target.value)}>
          <option value="english">English</option>
          <option value="hindi">Hindi</option>
          <option value="urdu">Urdu</option>
          <option value="auto">Auto-detect</option>
        </select>
        <input ref={fileRef} type="file" accept="audio/*,video/webm" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) decodeAndTranscribe(f); e.target.value = ''; }} />
        <button type="button" className="btn btn-primary btn-block" onClick={() => fileRef.current?.click()}><Upload size={15} /> Upload Audio</button>
        <button type="button" className={`btn btn-block ${recording ? 'btn-danger' : 'btn-secondary'}`} onClick={toggleMic}>
          {recording ? <Square size={15} /> : <Mic size={15} />} {recording ? 'Stop Recording' : 'Record Mic'}
        </button>
      </aside>
    </div>
  );
}

// 4. Text to Speech (kokoro-js English WAV + clearly labeled browser voice fallback)
export function TtsWorkspace() {
  const [text, setText] = useState('Welcome to Westmere Tools. Speech synthesis runs privately right inside your browser.');
  const [mode, setMode] = useState('kokoro');
  const [voice, setVoice] = useState(KOKORO_VOICES[0].id);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [wavUrl, setWavUrl] = useState('');
  const ttsRef = useRef(null);
  const wavUrlRef = useRef('');

  useEffect(() => () => { if (wavUrlRef.current) URL.revokeObjectURL(wavUrlRef.current); }, []);

  const runKokoro = async () => {
    setError('');
    setBusy(true);
    setStatus('Loading Kokoro-82M model (~80 MB, cached locally)…');
    try {
      if (!ttsRef.current) {
        const { KokoroTTS } = await import('kokoro-js');
        ttsRef.current = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
          dtype: 'q8',
          device: 'wasm',
        });
      }
      setStatus('Synthesizing speech…');
      const audio = await ttsRef.current.generate(text, { voice });
      const blob = encodeFloat32ToWav(audio.audio, audio.sampling_rate || 24000);
      if (wavUrlRef.current) URL.revokeObjectURL(wavUrlRef.current);
      const url = URL.createObjectURL(blob);
      wavUrlRef.current = url;
      setWavUrl(url);
      setStatus('Ready — WAV generated locally.');
    } catch (err) {
      setError(`Kokoro TTS failed: ${err?.message || 'error'}`);
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  const playBrowserVoice = () => {
    if (!('speechSynthesis' in window)) {
      setError('Browser speech synthesis is not supported on this device.');
      return;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="segmented" style={{ maxWidth: 360 }}>
          <button type="button" className={mode === 'kokoro' ? 'active' : ''} onClick={() => setMode('kokoro')}>Kokoro-82M (English WAV)</button>
          <button type="button" className={mode === 'browser' ? 'active' : ''} onClick={() => setMode('browser')}>Browser Voices (Playback)</button>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {status && <div className="alert alert-info">{status}</div>}
        {mode === 'browser' && (
          <div className="alert alert-warning" style={{ fontSize: 12.5 }}>
            Playback only — browser speechSynthesis supports Hindi, Urdu, and other OS voices, but does not expose downloadable WAV audio.
          </div>
        )}
        <textarea className="textarea-field" style={{ minHeight: 160 }} value={text} onChange={(e) => setText(e.target.value)} />
        {wavUrl && mode === 'kokoro' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <audio controls src={wavUrl} style={{ width: '100%' }} />
            <a href={wavUrl} download="speech.wav" className="btn btn-secondary btn-sm" style={{ alignSelf: 'start' }}>
              <Download size={14} /> Download WAV
            </a>
          </div>
        )}
      </div>
      <aside className="controls-panel">
        {mode === 'kokoro' ? (
          <>
            <select className="select-field" value={voice} onChange={(e) => setVoice(e.target.value)}>
              {KOKORO_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
            <button type="button" className="btn btn-primary btn-block" disabled={busy || !text.trim()} onClick={runKokoro}>
              <Volume2 size={15} /> {busy ? 'Synthesizing…' : 'Generate WAV'}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-primary btn-block" disabled={!text.trim()} onClick={playBrowserVoice}>
            <Volume2 size={15} /> Speak (Playback Only)
          </button>
        )}
      </aside>
    </div>
  );
}
