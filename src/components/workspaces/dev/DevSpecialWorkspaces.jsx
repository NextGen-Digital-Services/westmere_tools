import { useState, useEffect, useRef } from 'react';
import { Copy, Check, Download, RefreshCw, ShieldAlert, Upload, FileCode2, AlertTriangle } from 'lucide-react';
import { runTextTool } from '../../../services/processor';
import { downloadBlob, formatBytes } from '../../../utils/format';

function CopyBtn({ text, label = 'Copy' }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      disabled={!text}
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setOk(true);
        setTimeout(() => setOk(false), 1400);
      }}
    >
      {ok ? <Check size={14} /> : <Copy size={14} />}
      {ok ? 'Copied' : label}
    </button>
  );
}

// 1. JWT Decoder
export function JwtWorkspace({ tool }) {
  const [token, setToken] = useState('');
  const [res, setRes] = useState(null);

  useEffect(() => {
    if (!token.trim()) {
      setRes(null);
      return;
    }
    runTextTool(tool.id, token).then(setRes);
  }, [token, tool.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="alert alert-warning">
        <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          <strong>Signature not verified.</strong> Decoded claims are readable Base64URL data only — do not trust them as authenticated without server-side signature verification.
        </span>
      </div>

      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>JWT Token</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setToken(tool.sample)}>
              <FileCode2 size={14} /> Load sample
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setToken('')} disabled={!token}>
              Clear
            </button>
          </div>
        </div>
        <div style={{ padding: 14 }}>
          <textarea
            className="textarea-field"
            style={{ minHeight: 110, fontFamily: 'var(--font-mono)', fontSize: 13 }}
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </div>
      </div>

      {res && !res.ok && (
        <div className="alert alert-danger" role="alert"><span>{res.error}</span></div>
      )}

      {res?.ok && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          <div className="stage-card">
            <div className="stage-toolbar">
              <strong style={{ fontSize: 13 }}>Header</strong>
              <CopyBtn text={JSON.stringify(res.header, null, 2)} />
            </div>
            <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 13, overflow: 'auto' }}>
              {JSON.stringify(res.header, null, 2)}
            </pre>
          </div>

          <div className="stage-card">
            <div className="stage-toolbar">
              <strong style={{ fontSize: 13 }}>Payload</strong>
              <span className={`badge ${res.isExpired ? 'badge-danger' : 'badge-success'}`}>
                {res.expiryStatus}
              </span>
            </div>
            <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 13, overflow: 'auto' }}>
              {JSON.stringify(res.payload, null, 2)}
            </pre>
            {Object.keys(res.timestamps).length > 0 && (
              <div className="stats-strip">
                {Object.entries(res.timestamps).map(([k, v]) => (
                  <div key={k} className="stat-item">
                    <span className="stat-label">{k} (UTC)</span>
                    <span className="stat-val" style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)' }}>{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// 2. UUID Generator
export function UuidWorkspace({ tool }) {
  const [version, setVersion] = useState('v4');
  const [count, setCount] = useState(5);
  const [output, setOutput] = useState('');

  const generate = async (v = version, c = count) => {
    const res = await runTextTool(tool.id, '', { version: v, count: c });
    if (res.ok) setOutput(res.output);
  };

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, count]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Generated UUIDs ({count})</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => generate()}>
              <RefreshCw size={14} /> Regenerate
            </button>
            <CopyBtn text={output} />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([output], { type: 'text/plain' }), `uuids-${version}.txt`)}>
              <Download size={14} /> Save
            </button>
          </div>
        </div>
        <div style={{ padding: 14 }}>
          <textarea className="textarea-field" readOnly style={{ minHeight: 300, fontFamily: 'var(--font-mono)', fontSize: 13 }} value={output} />
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <span className="control-label">UUID version</span>
          <div className="segmented">
            <button type="button" className={version === 'v4' ? 'active' : ''} onClick={() => setVersion('v4')}>v4 (Random)</button>
            <button type="button" className={version === 'v7' ? 'active' : ''} onClick={() => setVersion('v7')}>v7 (Time-sorted)</button>
          </div>
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="uuid-cnt">Count (1–1000)</label>
          <input id="uuid-cnt" type="number" min={1} max={1000} className="input-field" value={count} onChange={(e) => setCount(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))} />
        </div>
      </aside>
    </div>
  );
}

// 3. Password Generator
export function PasswordWorkspace({ tool }) {
  const [opts, setOpts] = useState({ length: 20, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: false });
  const [res, setRes] = useState({ ok: true, output: '', entropyBits: 0, strength: '' });

  const generate = async (next = opts) => {
    setRes(await runTextTool(tool.id, '', next));
  };

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Generated Password</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => generate()}>
              <RefreshCw size={14} /> Regenerate
            </button>
            <CopyBtn text={res.output} />
          </div>
        </div>
        <div style={{ padding: 24 }}>
          {!res.ok ? (
            <div className="alert alert-danger">{res.error}</div>
          ) : (
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'clamp(1.1rem, 2.2vw, 1.5rem)', fontWeight: 600, wordBreak: 'break-all', padding: 20, borderRadius: 12, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
              {res.output}
            </div>
          )}
        </div>
        {res.ok && (
          <div className="stats-strip">
            <div className="stat-item"><span className="stat-label">Strength</span><span className="stat-val good">{res.strength}</span></div>
            <div className="stat-item"><span className="stat-label">Entropy</span><span className="stat-val">{res.entropyBits} bits</span></div>
            <div className="stat-item"><span className="stat-label">RNG</span><span className="stat-val">Web Crypto</span></div>
          </div>
        )}
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <label className="control-label" htmlFor="pw-len">
            <span>Length</span>
            <span className="control-value">{opts.length}</span>
          </label>
          <input id="pw-len" type="range" className="range-input" min={4} max={128} value={opts.length} onChange={(e) => setOpts((p) => ({ ...p, length: Number(e.target.value) }))} />
        </div>
        {[
          ['upper', 'Uppercase (A–Z)'],
          ['lower', 'Lowercase (a–z)'],
          ['digits', 'Numbers (0–9)'],
          ['symbols', 'Symbols (!@#$%…)'],
          ['excludeAmbiguous', 'Exclude ambiguous (O, 0, l, 1)'],
        ].map(([k, label]) => (
          <label key={k} className="checkbox-row" style={{ minHeight: 36, padding: 0 }}>
            <input type="checkbox" checked={opts[k]} onChange={(e) => setOpts((p) => ({ ...p, [k]: e.target.checked }))} />
            <span>{label}</span>
          </label>
        ))}
      </aside>
    </div>
  );
}

// 4. Hash Generator
export function HashWorkspace({ tool }) {
  const [input, setInput] = useState('');
  const [fileName, setFileName] = useState('');
  const [res, setRes] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (fileName) return;
    let active = true;
    runTextTool(tool.id, input).then((r) => active && setRes(r));
    return () => {
      active = false;
    };
  }, [input, fileName, tool.id]);

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(`${f.name} (${formatBytes(f.size)})`);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const r = await runTextTool(tool.id, '', { bytes });
    setRes(r);
    e.target.value = '';
  };

  const rows = res?.ok
    ? [
        { label: 'MD5', value: res.md5, unsafe: true },
        { label: 'SHA-1', value: res.sha1, unsafe: true },
        { label: 'SHA-256', value: res.sha256, unsafe: false },
        { label: 'SHA-512', value: res.sha512, unsafe: false },
      ]
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>{fileName ? `File: ${fileName}` : 'Text Input'}</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFileName(''); setInput(tool.sample); }}>
              <FileCode2 size={14} /> Load sample ("abc")
            </button>
            <input ref={fileRef} type="file" className="sr-only" onChange={handleFile} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Hash file
            </button>
            {(input || fileName) && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setFileName(''); setInput(''); }}>
                Clear
              </button>
            )}
          </div>
        </div>
        <div style={{ padding: 14 }}>
          <textarea
            className="textarea-field"
            style={{ minHeight: 110, fontFamily: 'var(--font-mono)', fontSize: 13 }}
            placeholder="Type text to hash (or click Hash file above)…"
            value={input}
            onChange={(e) => {
              setFileName('');
              setInput(e.target.value);
            }}
          />
        </div>
      </div>

      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {rows.map((r) => (
          <div key={r.label} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 13 }}>{r.label}</strong>
                {r.unsafe && <span className="badge badge-warning">Unsafe for security</span>}
              </div>
              <CopyBtn text={r.value} />
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, wordBreak: 'break-all' }}>{r.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 5. Regex Tester (runs in dedicated worker with 1.5s timeout)
export function RegexWorkspace({ tool }) {
  const [pattern, setPattern] = useState('[\\w.-]+@[\\w.-]+\\.\\w+');
  const [flags, setFlags] = useState('gi');
  const [replacement, setReplacement] = useState('[EMAIL]');
  const [text, setText] = useState(tool.sample);
  const [res, setRes] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const r = await runTextTool(tool.id, text, { pattern, flags, replacement });
      if (active) setRes(r);
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [text, pattern, flags, replacement, tool.id]);

  const highlighted = () => {
    if (!res?.ok || !res.matches?.length) return text;
    const nodes = [];
    let cursor = 0;
    res.matches.forEach((m, i) => {
      if (m.index > cursor) nodes.push(text.slice(cursor, m.index));
      nodes.push(
        <mark key={i} style={{ background: 'var(--accent-soft)', color: 'var(--gold-text)', borderRadius: 3, padding: '0 2px', fontWeight: 600 }}>
          {m.match || '∅'}
        </mark>
      );
      cursor = m.index + m.length;
    });
    if (cursor < text.length) nodes.push(text.slice(cursor));
    return nodes;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 110px', gap: 10 }}>
        <div className="control-group">
          <label className="control-label" htmlFor="rx-pat">Pattern</label>
          <input id="rx-pat" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={pattern} onChange={(e) => setPattern(e.target.value)} />
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="rx-flg">Flags</label>
          <input id="rx-flg" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={flags} onChange={(e) => setFlags(e.target.value)} />
        </div>
        <div className="control-group" style={{ gridColumn: '1 / -1' }}>
          <label className="control-label" htmlFor="rx-rep">Replacement (optional)</label>
          <input id="rx-rep" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={replacement} onChange={(e) => setReplacement(e.target.value)} />
        </div>
      </div>

      {res && !res.ok && (
        <div className="alert alert-danger" role="alert"><span>{res.error}</span></div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="stage-card">
          <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Test String</strong></div>
          <div style={{ padding: 14 }}>
            <textarea className="textarea-field" style={{ minHeight: 160, fontFamily: 'var(--font-mono)', fontSize: 13 }} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
        <div className="stage-card">
          <div className="stage-toolbar">
            <strong style={{ fontSize: 13 }}>Highlights ({res?.ok ? res.count : 0} matches)</strong>
          </div>
          <div style={{ padding: 14, fontFamily: 'var(--font-mono)', fontSize: 13, whiteSpace: 'pre-wrap', minHeight: 160, background: 'var(--bg-subtle)' }}>
            {highlighted()}
          </div>
        </div>
      </div>

      {res?.ok && (
        <div className="stage-card">
          <div className="stage-toolbar">
            <strong style={{ fontSize: 13 }}>Replace Preview</strong>
            <CopyBtn text={res.replaced} />
          </div>
          <pre style={{ margin: 0, padding: 14, fontFamily: 'var(--font-mono)', fontSize: 13, whiteSpace: 'pre-wrap' }}>{res.replaced}</pre>
        </div>
      )}
    </div>
  );
}

// 6. Unix Timestamp Converter
export function TimestampWorkspace({ tool }) {
  const [input, setInput] = useState('0');
  const [unit, setUnit] = useState('auto');
  const [res, setRes] = useState(null);

  useEffect(() => {
    runTextTool(tool.id, input, { unit }).then(setRes);
  }, [input, unit, tool.id]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Converted Values</strong>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>
            Use now
          </button>
        </div>
        <div style={{ padding: 20 }}>
          {!res?.ok ? (
            <div className="alert alert-danger">{res?.error}</div>
          ) : (
            <div className="stats-strip" style={{ borderTop: 0, padding: 0, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <div className="stat-item"><span className="stat-label">UTC (ISO 8601)</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>{res.utc}</span></div>
              <div className="stat-item"><span className="stat-label">Local Time</span><span className="stat-val" style={{ fontSize: 14 }}>{res.local}</span></div>
              <div className="stat-item"><span className="stat-label">Unix Seconds</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>{res.seconds}</span></div>
              <div className="stat-item"><span className="stat-label">Unix Milliseconds</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>{res.milliseconds}</span></div>
            </div>
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <label className="control-label" htmlFor="ts-in">Timestamp or Date String</label>
          <input id="ts-in" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={input} onChange={(e) => setInput(e.target.value)} placeholder="0 or 2026-01-15T12:00:00Z" />
        </div>
        <div className="control-group">
          <span className="control-label">Numeric input unit</span>
          <div className="segmented">
            {[['auto', 'Auto'], ['s', 'Seconds'], ['ms', 'Milliseconds']].map(([id, label]) => (
              <button key={id} type="button" className={unit === id ? 'active' : ''} onClick={() => setUnit(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

// 7. QR Code Generator
export function QrWorkspace({ tool }) {
  const [opts, setOpts] = useState({
    mode: 'text',
    text: 'https://westmeretools.example',
    ssid: '',
    password: '',
    auth: 'WPA',
    name: '',
    phone: '',
    email: '',
    size: 320,
    fg: '#0B1F3A',
    bg: '#FFFFFF',
  });
  const [res, setRes] = useState(null);
  const update = (p) => setOpts((prev) => ({ ...prev, ...p }));

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const r = await runTextTool(tool.id, '', opts);
      if (active) setRes(r);
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [opts, tool.id]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>QR Preview</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!res?.ok}
              onClick={() => downloadBlob(new Blob([res.svg], { type: 'image/svg+xml' }), 'qrcode.svg')}
            >
              <Download size={14} /> SVG
            </button>
            <a
              href={res?.ok ? res.pngDataUrl : undefined}
              download="qrcode.png"
              className={`btn btn-primary btn-sm ${!res?.ok ? 'disabled' : ''}`}
              aria-disabled={!res?.ok}
            >
              <Download size={14} /> PNG
            </a>
          </div>
        </div>
        <div className="stage-canvas-area checkerboard" style={{ flexDirection: 'column', gap: 12 }}>
          {res?.ok ? (
            <>
              <img src={res.pngDataUrl} alt="Generated QR code" style={{ borderRadius: 8, maxWidth: '100%' }} />
              {res.lowContrastWarning && (
                <div className="alert alert-warning">
                  <AlertTriangle size={16} />
                  <span>Low contrast ({res.contrast.ratio}:1). Use a darker foreground on a light background for reliable scanning.</span>
                </div>
              )}
            </>
          ) : (
            <p>{res?.error || 'Fill in the fields to generate a QR code.'}</p>
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="segmented">
          {[['text', 'Text / URL'], ['wifi', 'Wi-Fi'], ['vcard', 'vCard']].map(([id, label]) => (
            <button key={id} type="button" className={opts.mode === id ? 'active' : ''} onClick={() => update({ mode: id })}>
              {label}
            </button>
          ))}
        </div>

        {opts.mode === 'text' && (
          <div className="control-group">
            <label className="control-label" htmlFor="qr-text">Text or URL</label>
            <textarea id="qr-text" className="textarea-field" value={opts.text} onChange={(e) => update({ text: e.target.value })} />
          </div>
        )}

        {opts.mode === 'wifi' && (
          <>
            <div className="control-group">
              <label className="control-label" htmlFor="qr-ssid">Network name (SSID)</label>
              <input id="qr-ssid" className="input-field" value={opts.ssid} onChange={(e) => update({ ssid: e.target.value })} />
            </div>
            <div className="control-group">
              <label className="control-label" htmlFor="qr-wpass">Password</label>
              <input id="qr-wpass" className="input-field" value={opts.password} onChange={(e) => update({ password: e.target.value })} />
            </div>
            <select className="select-field" value={opts.auth} onChange={(e) => update({ auth: e.target.value })}>
              <option value="WPA">WPA/WPA2</option>
              <option value="WEP">WEP</option>
              <option value="nopass">Open (no password)</option>
            </select>
          </>
        )}

        {opts.mode === 'vcard' && (
          <>
            <input className="input-field" placeholder="Full name" value={opts.name} onChange={(e) => update({ name: e.target.value })} />
            <input className="input-field" placeholder="Phone" value={opts.phone} onChange={(e) => update({ phone: e.target.value })} />
            <input className="input-field" placeholder="Email" value={opts.email} onChange={(e) => update({ email: e.target.value })} />
          </>
        )}

        <div className="control-row-2">
          <div className="control-group">
            <span className="control-label">Foreground</span>
            <input type="color" className="color-swatch-input" value={opts.fg} onChange={(e) => update({ fg: e.target.value })} />
          </div>
          <div className="control-group">
            <span className="control-label">Background</span>
            <input type="color" className="color-swatch-input" value={opts.bg} onChange={(e) => update({ bg: e.target.value })} />
          </div>
        </div>

        <div className="control-group">
          <label className="control-label" htmlFor="qr-sz">
            <span>Size</span>
            <span className="control-value">{opts.size}px</span>
          </label>
          <input id="qr-sz" type="range" className="range-input" min={160} max={768} step={32} value={opts.size} onChange={(e) => update({ size: Number(e.target.value) })} />
        </div>
      </aside>
    </div>
  );
}

// 8. Color Converter & WCAG Contrast Checker
export function ColorWorkspace({ tool }) {
  const [input, setInput] = useState('#C9A24B');
  const [compareBg, setCompareBg] = useState('#FFFFFF');
  const [res, setRes] = useState(null);

  useEffect(() => {
    runTextTool(tool.id, input, { compareBg }).then(setRes);
  }, [input, compareBg, tool.id]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Converted Values &amp; Contrast</strong>
        </div>
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!res?.ok ? (
            <div className="alert alert-danger">{res?.error}</div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 110, borderRadius: 12, background: compareBg, color: res.hex, border: '1px solid var(--border)', fontSize: 22, fontWeight: 700 }}>
                WESTMERE TOOLS Preview
              </div>
              <div className="stats-strip" style={{ borderTop: 0, padding: 0, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
                <div className="stat-item"><span className="stat-label">HEX</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)' }}>{res.hex}</span><CopyBtn text={res.hex} /></div>
                <div className="stat-item"><span className="stat-label">RGB</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)' }}>{res.rgbStr}</span><CopyBtn text={res.rgbStr} /></div>
                <div className="stat-item"><span className="stat-label">HSL</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)' }}>{res.hslStr}</span><CopyBtn text={res.hslStr} /></div>
                <div className="stat-item">
                  <span className="stat-label">WCAG Contrast</span>
                  <span className="stat-val">{res.contrast.ratio}:1</span>
                  <span className={`badge ${res.contrast.aaNormal ? 'badge-success' : res.contrast.aaLarge ? 'badge-warning' : 'badge-danger'}`}>
                    {res.contrast.aaaNormal ? 'AAA Pass' : res.contrast.aaNormal ? 'AA Pass' : res.contrast.aaLarge ? 'AA Large Only' : 'Fail'}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <label className="control-label" htmlFor="clr-in">Color (HEX, RGB, or HSL)</label>
          <div className="color-row">
            <input type="color" className="color-swatch-input" value={res?.ok ? res.hex : '#C9A24B'} onChange={(e) => setInput(e.target.value.toUpperCase())} />
            <input id="clr-in" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={input} onChange={(e) => setInput(e.target.value)} />
          </div>
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="clr-bg">Compare background</label>
          <div className="color-row">
            <input type="color" className="color-swatch-input" value={compareBg} onChange={(e) => setCompareBg(e.target.value.toUpperCase())} />
            <input id="clr-bg" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={compareBg} onChange={(e) => setCompareBg(e.target.value)} />
          </div>
        </div>
      </aside>
    </div>
  );
}
