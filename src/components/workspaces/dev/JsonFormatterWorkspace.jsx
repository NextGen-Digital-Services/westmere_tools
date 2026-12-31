import { useState, useEffect, useRef } from 'react';
import { Copy, Check, Trash2, Download, Upload, FileCode2 } from 'lucide-react';
import { runTextTool } from '../../../services/processor';
import { downloadBlob, formatBytes } from '../../../utils/format';

function JsonTreeNode({ label, value, depth = 0 }) {
  const isObj = value !== null && typeof value === 'object';
  const [open, setOpen] = useState(depth < 2);

  if (!isObj) {
    const color =
      typeof value === 'string'
        ? 'var(--success)'
        : typeof value === 'number'
        ? 'var(--gold-text)'
        : typeof value === 'boolean'
        ? 'var(--primary)'
        : 'var(--text-muted)';
    return (
      <div style={{ paddingLeft: depth * 16, fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.6 }}>
        {label !== undefined && <span style={{ color: 'var(--text)' }}>{JSON.stringify(label)}: </span>}
        <span style={{ color }}>{JSON.stringify(value)}</span>
      </div>
    );
  }

  const isArr = Array.isArray(value);
  const entries = isArr ? value.map((v, i) => [i, v]) : Object.entries(value);
  return (
    <div style={{ paddingLeft: depth * 16, fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.6 }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ border: 0, background: 'transparent', padding: 0, fontFamily: 'inherit', fontWeight: 600, color: 'var(--text)' }}
      >
        {open ? '▾ ' : '▸ '}
        {label !== undefined && `${JSON.stringify(label)}: `}
        {isArr ? `Array(${entries.length})` : `Object(${entries.length})`}
      </button>
      {open && entries.map(([k, v]) => <JsonTreeNode key={k} label={k} value={v} depth={depth + 1} />)}
    </div>
  );
}

export function JsonFormatterWorkspace({ tool }) {
  const [input, setInput] = useState('');
  const [indent, setIndent] = useState('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [view, setView] = useState('text'); // text | tree
  const [output, setOutput] = useState('');
  const [parsed, setParsed] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!input.trim()) {
      setOutput('');
      setParsed(null);
      setError('');
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await runTextTool(tool.id, input, { indent, sortKeys });
      if (cancelled) return;
      if (!res.ok) {
        setError(`Line ${res.line}, Column ${res.column}: ${res.error}`);
        setOutput('');
        setParsed(null);
      } else {
        setError('');
        setOutput(res.output);
        setParsed(res.bytes <= 250_000 ? res.value : null);
      }
    }, 100);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [input, indent, sortKeys, tool.id]);

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <div className="segmented" style={{ width: 260 }}>
            {[['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tabs']].map(([id, label]) => (
              <button key={id} type="button" className={indent === id ? 'active' : ''} onClick={() => setIndent(id)}>
                {label}
              </button>
            ))}
          </div>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />
            <span>Sort keys</span>
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInput(tool.sample)}>
            <FileCode2 size={14} /> Load sample
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json,.txt"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setInput(await f.text());
              e.target.value = '';
            }}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Upload JSON
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        <div className="stage-card">
          <div className="stage-toolbar">
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              Input <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>({formatBytes(new TextEncoder().encode(input).length)})</span>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInput('')} disabled={!input}>
              <Trash2 size={14} /> Clear
            </button>
          </div>
          <div style={{ padding: 14 }}>
            <textarea
              className="textarea-field"
              spellCheck={false}
              style={{ minHeight: 320, fontFamily: 'var(--font-mono)', fontSize: 13 }}
              value={input}
              placeholder='{"key": "value"}'
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="stage-card">
          <div className="stage-toolbar">
            <div className="segmented" style={{ width: 170 }}>
              <button type="button" className={view === 'text' ? 'active' : ''} onClick={() => setView('text')}>Text</button>
              <button type="button" className={view === 'tree' ? 'active' : ''} onClick={() => setView('tree')}>Tree View</button>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy} disabled={!output}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!output}
                onClick={() => downloadBlob(new Blob([output], { type: 'application/json' }), 'formatted.json')}
              >
                <Download size={14} /> Save
              </button>
            </div>
          </div>
          <div style={{ padding: 14 }}>
            {view === 'tree' ? (
              <div style={{ minHeight: 320, maxHeight: 480, overflow: 'auto', background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                {parsed !== null ? (
                  <JsonTreeNode value={parsed} />
                ) : (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {output ? 'Tree view is disabled for JSON larger than 250 KB to keep the browser responsive.' : 'Enter valid JSON to inspect its tree.'}
                  </span>
                )}
              </div>
            ) : (
              <textarea
                className="textarea-field"
                readOnly
                style={{ minHeight: 320, fontFamily: 'var(--font-mono)', fontSize: 13, background: 'var(--bg-subtle)' }}
                value={output}
                placeholder="Formatted JSON appears here…"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
