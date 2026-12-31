import { useState, useEffect, useRef } from 'react';
import { Copy, Check, Trash2, Download, Upload, FileCode2, Play } from 'lucide-react';
import { runTextTool } from '../../../services/processor';
import { downloadBlob, formatBytes } from '../../../utils/format';

function getDownloadMeta(tool) {
  const map = {
    'json-validator': ['json', 'application/json'],
    'json-minifier': ['min.json', 'application/json'],
    'json-to-csv': ['csv', 'text/csv'],
    'csv-to-json': ['json', 'application/json'],
    'html-formatter': ['html', 'text/html'],
    'css-minifier': ['min.css', 'text/css'],
    'js-minifier': ['min.js', 'application/javascript'],
    'xml-formatter': ['xml', 'application/xml'],
    'sql-formatter': ['sql', 'text/plain'],
    'html-to-markdown': ['md', 'text/markdown'],
  };
  return map[tool.id] || ['txt', 'text/plain'];
}

function getDefaultOptions(toolId) {
  switch (toolId) {
    case 'json-to-csv':
      return { delimiter: ',', escapeFormulas: true };
    case 'csv-to-json':
      return { header: true, delimiter: '', dynamicTyping: false };
    case 'base64-encode':
    case 'base64-decode':
      return { urlSafe: false };
    case 'url-encode':
      return { mode: 'component' };
    case 'url-decode':
      return { mode: 'component', plusAsSpace: false };
    case 'html-formatter':
      return { indentSize: 2, indent: 'space' };
    case 'html-entity-encoder':
      return { mode: 'encode', encodeAllNonAscii: false };
    case 'xml-formatter':
      return { indent: '2' };
    case 'sql-formatter':
      return { language: 'sql', indentSize: 2, keywordCase: 'upper' };
    case 'case-converter':
      return { mode: 'upper' };
    case 'remove-duplicate-lines':
      return { caseSensitive: false, trim: true };
    case 'remove-extra-spaces':
      return { collapseSpaces: true, tabsToSpaces: true, trimLines: true, removeBlankLines: false };
    case 'text-sorter':
      return { mode: 'az', ignoreCase: true, removeEmpty: false };
    case 'slug-generator':
      return { separator: '-', lowercase: true, transliterate: true };
    case 'text-reverser':
      return { mode: 'chars' };
    default:
      return {};
  }
}

export function StandardTextWorkspace({ tool }) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [options, setOptions] = useState(() => getDefaultOptions(tool.id));
  const [error, setError] = useState('');
  const [stats, setStats] = useState([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef(null);
  const runIdRef = useRef(0);

  const update = (patch) => setOptions((prev) => ({ ...prev, ...patch }));

  const execute = async (textVal, optsVal) => {
    const id = ++runIdRef.current;
    if (!textVal && tool.id !== 'json-validator') {
      setOutput('');
      setError('');
      setStats([]);
      return;
    }
    setBusy(true);
    try {
      const res = await runTextTool(tool.id, textVal, optsVal);
      if (id !== runIdRef.current) return;

      if (tool.id === 'json-validator') {
        if (res.valid) {
          setError('');
          setOutput(`Valid JSON (${res.type}${res.keys ? `, ${res.keys} top-level keys` : ''})`);
          setStats([
            { label: 'Status', value: 'Valid' },
            { label: 'Type', value: res.type },
            { label: 'Size', value: formatBytes(res.byteSize) },
          ]);
        } else {
          setOutput('');
          setError(`Line ${res.line}, Column ${res.column}: ${res.error}`);
          setStats([
            { label: 'Status', value: 'Invalid' },
            { label: 'Line', value: String(res.line) },
            { label: 'Column', value: String(res.column) },
          ]);
        }
        return;
      }

      if (!res.ok) {
        setOutput('');
        const loc = res.line ? `Line ${res.line}, Column ${res.column || 1}: ` : '';
        setError(`${loc}${res.error || 'Could not process input.'}`);
        setStats([]);
        return;
      }

      setError('');
      setOutput(res.output ?? '');

      const nextStats = [];
      if (typeof res.bytesSaved === 'number') {
        nextStats.push({ label: 'Original', value: formatBytes(res.originalBytes) });
        nextStats.push({ label: 'Minified', value: formatBytes(res.minifiedBytes) });
        nextStats.push({ label: 'Saved', value: formatBytes(res.bytesSaved) });
      }
      if (typeof res.removedCount === 'number') {
        nextStats.push({ label: 'Original Lines', value: String(res.originalCount) });
        nextStats.push({ label: 'Unique Lines', value: String(res.uniqueCount) });
        nextStats.push({ label: 'Removed', value: String(res.removedCount) });
      }
      if (typeof res.rows === 'number') {
        nextStats.push({ label: 'Rows', value: String(res.rows) });
      }
      if (typeof res.columns === 'number') {
        nextStats.push({ label: 'Columns', value: String(res.columns) });
      }
      setStats(nextStats);
    } catch (err) {
      if (id !== runIdRef.current) return;
      setError(err?.message || 'Unexpected processing error.');
      setOutput('');
    } finally {
      if (id === runIdRef.current) setBusy(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => execute(input, options), input.length > 50_000 ? 220 : 80);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, options, tool.id]);

  const inputBytes = new TextEncoder().encode(input).length;
  const outputBytes = new TextEncoder().encode(output).length;

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const handleDownload = () => {
    if (!output) return;
    const [ext, mime] = getDownloadMeta(tool);
    downloadBlob(new Blob([output], { type: mime }), `${tool.slug}.${ext}`);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setInput(text);
    e.target.value = '';
  };

  const renderControls = () => {
    if (tool.id === 'json-to-csv') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
            Delimiter
            <select className="select-field" style={{ width: 130, minHeight: 38 }} value={options.delimiter} onChange={(e) => update({ delimiter: e.target.value })}>
              <option value=",">Comma (,)</option>
              <option value=";">Semicolon (;)</option>
              <option value="tab">Tab</option>
            </select>
          </label>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.escapeFormulas} onChange={(e) => update({ escapeFormulas: e.target.checked })} />
            <span>Escape formula cells (= + - @)</span>
          </label>
        </div>
      );
    }
    if (tool.id === 'csv-to-json') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.header} onChange={(e) => update({ header: e.target.checked })} />
            <span>First row is header</span>
          </label>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.dynamicTyping} onChange={(e) => update({ dynamicTyping: e.target.checked })} />
            <span>Parse numbers &amp; booleans</span>
          </label>
        </div>
      );
    }
    if (tool.id === 'base64-encode' || tool.id === 'base64-decode') {
      return (
        <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
          <input type="checkbox" checked={options.urlSafe} onChange={(e) => update({ urlSafe: e.target.checked })} />
          <span>URL-safe alphabet (- and _, no trailing padding)</span>
        </label>
      );
    }
    if (tool.id === 'url-encode' || tool.id === 'url-decode') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div className="segmented" style={{ width: 280 }}>
            <button type="button" className={options.mode === 'component' ? 'active' : ''} onClick={() => update({ mode: 'component' })}>
              Component
            </button>
            <button type="button" className={options.mode === 'full' ? 'active' : ''} onClick={() => update({ mode: 'full' })}>
              Full URL
            </button>
          </div>
          {tool.id === 'url-decode' && (
            <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
              <input type="checkbox" checked={options.plusAsSpace} onChange={(e) => update({ plusAsSpace: e.target.checked })} />
              <span>Treat + as space</span>
            </label>
          )}
        </div>
      );
    }
    if (tool.id === 'html-entity-encoder') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div className="segmented" style={{ width: 240 }}>
            <button type="button" className={options.mode === 'encode' ? 'active' : ''} onClick={() => update({ mode: 'encode' })}>
              Encode
            </button>
            <button type="button" className={options.mode === 'decode' ? 'active' : ''} onClick={() => update({ mode: 'decode' })}>
              Decode
            </button>
          </div>
          {options.mode === 'encode' && (
            <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
              <input type="checkbox" checked={options.encodeAllNonAscii} onChange={(e) => update({ encodeAllNonAscii: e.target.checked })} />
              <span>Encode non-ASCII characters</span>
            </label>
          )}
        </div>
      );
    }
    if (tool.id === 'html-formatter' || tool.id === 'xml-formatter') {
      return (
        <div className="segmented" style={{ width: 280 }}>
          {['2', '4', 'tab'].map((v) => (
            <button
              key={v}
              type="button"
              className={(tool.id === 'xml-formatter' ? options.indent : options.indent === 'tab' ? 'tab' : String(options.indentSize)) === v ? 'active' : ''}
              onClick={() =>
                tool.id === 'xml-formatter'
                  ? update({ indent: v })
                  : update(v === 'tab' ? { indent: 'tab' } : { indent: 'space', indentSize: Number(v) })
              }
            >
              {v === 'tab' ? 'Tabs' : `${v} spaces`}
            </button>
          ))}
        </div>
      );
    }
    if (tool.id === 'sql-formatter') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
            Dialect
            <select className="select-field" style={{ width: 160, minHeight: 38 }} value={options.language} onChange={(e) => update({ language: e.target.value })}>
              <option value="sql">Standard SQL</option>
              <option value="postgresql">PostgreSQL</option>
              <option value="mysql">MySQL</option>
              <option value="sqlite">SQLite</option>
              <option value="tsql">T-SQL (SQL Server)</option>
            </select>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
            Keywords
            <select className="select-field" style={{ width: 130, minHeight: 38 }} value={options.keywordCase} onChange={(e) => update({ keywordCase: e.target.value })}>
              <option value="upper">UPPER</option>
              <option value="lower">lower</option>
              <option value="preserve">Preserve</option>
            </select>
          </label>
        </div>
      );
    }
    if (tool.id === 'case-converter') {
      const modes = [
        ['upper', 'UPPER'],
        ['lower', 'lower'],
        ['title', 'Title'],
        ['sentence', 'Sentence'],
        ['camel', 'camelCase'],
        ['snake', 'snake_case'],
        ['kebab', 'kebab-case'],
      ];
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {modes.map(([id, label]) => (
            <button key={id} type="button" className={`btn btn-sm ${options.mode === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => update({ mode: id })}>
              {label}
            </button>
          ))}
        </div>
      );
    }
    if (tool.id === 'remove-duplicate-lines') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.caseSensitive} onChange={(e) => update({ caseSensitive: e.target.checked })} />
            <span>Case sensitive</span>
          </label>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.trim} onChange={(e) => update({ trim: e.target.checked })} />
            <span>Trim whitespace</span>
          </label>
        </div>
      );
    }
    if (tool.id === 'remove-extra-spaces') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          {[
            ['collapseSpaces', 'Collapse spaces'],
            ['tabsToSpaces', 'Tabs → spaces'],
            ['trimLines', 'Trim lines'],
            ['removeBlankLines', 'Remove blank lines'],
          ].map(([key, label]) => (
            <label key={key} className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
              <input type="checkbox" checked={Boolean(options[key])} onChange={(e) => update({ [key]: e.target.checked })} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      );
    }
    if (tool.id === 'text-sorter') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
          <div className="segmented" style={{ width: 320 }}>
            {[['az', 'A–Z'], ['za', 'Z–A'], ['numeric', '1–9'], ['length', 'Length']].map(([id, label]) => (
              <button key={id} type="button" className={options.mode === id ? 'active' : ''} onClick={() => update({ mode: id })}>
                {label}
              </button>
            ))}
          </div>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.ignoreCase} onChange={(e) => update({ ignoreCase: e.target.checked })} />
            <span>Ignore case</span>
          </label>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.removeEmpty} onChange={(e) => update({ removeEmpty: e.target.checked })} />
            <span>Drop empty lines</span>
          </label>
        </div>
      );
    }
    if (tool.id === 'slug-generator') {
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div className="segmented" style={{ width: 200 }}>
            <button type="button" className={options.separator === '-' ? 'active' : ''} onClick={() => update({ separator: '-' })}>
              Hyphen (-)
            </button>
            <button type="button" className={options.separator === '_' ? 'active' : ''} onClick={() => update({ separator: '_' })}>
              Underscore (_)
            </button>
          </div>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.lowercase} onChange={(e) => update({ lowercase: e.target.checked })} />
            <span>Lowercase</span>
          </label>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={options.transliterate} onChange={(e) => update({ transliterate: e.target.checked })} />
            <span>Transliterate / strip non-Latin</span>
          </label>
        </div>
      );
    }
    if (tool.id === 'text-reverser') {
      return (
        <div className="segmented" style={{ width: 300 }}>
          {[['chars', 'Characters'], ['words', 'Words'], ['lines', 'Lines']].map(([id, label]) => (
            <button key={id} type="button" className={options.mode === id ? 'active' : ''} onClick={() => update({ mode: id })}>
              {label}
            </button>
          ))}
        </div>
      );
    }
    return null;
  };

  const controls = renderControls();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          {controls}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {tool.sample && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInput(tool.sample)}>
              <FileCode2 size={14} /> Load sample
            </button>
          )}
          <input ref={fileRef} type="file" className="sr-only" onChange={handleFile} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Upload file
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => execute(input, options)} disabled={busy}>
            <Play size={14} /> {busy ? 'Running…' : 'Run'}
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
              Input <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>({input.length.toLocaleString()} chars · {formatBytes(inputBytes)})</span>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInput('')} disabled={!input}>
              <Trash2 size={14} /> Clear
            </button>
          </div>
          <div style={{ padding: 14 }}>
            <textarea
              className="textarea-field"
              dir="auto"
              spellCheck={false}
              style={{ minHeight: 280, fontFamily: 'var(--font-mono)', fontSize: 13 }}
              value={input}
              placeholder="Paste, type, or upload input here…"
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="stage-card">
          <div className="stage-toolbar">
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              Output <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>({output.length.toLocaleString()} chars · {formatBytes(outputBytes)})</span>
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy} disabled={!output}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload} disabled={!output}>
                <Download size={14} /> Download
              </button>
            </div>
          </div>
          <div style={{ padding: 14 }}>
            <textarea
              className="textarea-field"
              dir="auto"
              readOnly
              style={{ minHeight: 280, fontFamily: 'var(--font-mono)', fontSize: 13, background: 'var(--bg-subtle)' }}
              value={output}
              placeholder="Result will appear here…"
            />
          </div>
        </div>
      </div>

      {stats.length > 0 && (
        <div className="stage-card">
          <div className="stats-strip" style={{ borderTop: 0 }}>
            {stats.map((s) => (
              <div key={s.label} className="stat-item">
                <span className="stat-label">{s.label}</span>
                <span className="stat-val">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
