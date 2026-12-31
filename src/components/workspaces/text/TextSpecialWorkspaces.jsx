import { useState, useEffect } from 'react';
import { Copy, Check, Download, RefreshCw, FileCode2, Trash2 } from 'lucide-react';
import { runTextTool } from '../../../services/processor';
import { downloadBlob, formatBytes } from '../../../utils/format';

function CopyBtn({ text }) {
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
      {ok ? 'Copied' : 'Copy'}
    </button>
  );
}

// 1. Word / Character / Sentence Counter
export function TextCounterWorkspace({ tool }) {
  const [text, setText] = useState('');
  const [counts, setCounts] = useState({
    words: 0,
    characters: 0,
    charactersNoSpaces: 0,
    sentences: 0,
    lines: 0,
    paragraphs: 0,
    bytes: 0,
    codePoints: 0,
  });

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      const r = await runTextTool(tool.id, text);
      if (active && r.ok) setCounts(r);
    }, text.length > 50_000 ? 180 : 40);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [text, tool.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card">
        <div className="stats-strip" style={{ borderTop: 0 }}>
          <div className="stat-item"><span className="stat-label">Words</span><span className="stat-val">{counts.words}</span></div>
          <div className="stat-item"><span className="stat-label">Characters</span><span className="stat-val">{counts.characters}</span></div>
          <div className="stat-item"><span className="stat-label">No Spaces</span><span className="stat-val">{counts.charactersNoSpaces}</span></div>
          <div className="stat-item"><span className="stat-label">Sentences</span><span className="stat-val">{counts.sentences}</span></div>
          <div className="stat-item"><span className="stat-label">Lines</span><span className="stat-val">{counts.lines}</span></div>
          <div className="stat-item"><span className="stat-label">Paragraphs</span><span className="stat-val">{counts.paragraphs}</span></div>
          <div className="stat-item"><span className="stat-label">UTF-8 Size</span><span className="stat-val">{formatBytes(counts.bytes)}</span></div>
        </div>
      </div>

      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Text (English, Hindi, Urdu RTL, emoji)</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setText(tool.sample)}>
              <FileCode2 size={14} /> Load sample
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setText('')} disabled={!text}>
              <Trash2 size={14} /> Clear
            </button>
          </div>
        </div>
        <div style={{ padding: 14 }}>
          <textarea
            className="textarea-field"
            dir="auto"
            style={{ minHeight: 280, fontSize: 15 }}
            placeholder="Start typing or paste text here…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}

// 2. Diff Checker
export function DiffWorkspace({ tool }) {
  const [left, setLeft] = useState('WESTMERE TOOLS v1\nFast local processing\nDark theme');
  const [right, setRight] = useState('WESTMERE TOOLS v2\nFast local processing\nLight and dark themes');
  const [mode, setMode] = useState('lines');
  const [view, setView] = useState('inline');
  const [res, setRes] = useState(null);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      const r = await runTextTool(tool.id, left, { compareText: right, mode });
      if (active) setRes(r);
    }, 100);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [left, right, mode, tool.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="segmented" style={{ width: 260 }}>
          {[['lines', 'Lines'], ['words', 'Words'], ['chars', 'Chars']].map(([id, label]) => (
            <button key={id} type="button" className={mode === id ? 'active' : ''} onClick={() => setMode(id)}>{label}</button>
          ))}
        </div>
        <div className="segmented" style={{ width: 240 }}>
          <button type="button" className={view === 'inline' ? 'active' : ''} onClick={() => setView('inline')}>Inline</button>
          <button type="button" className={view === 'side' ? 'active' : ''} onClick={() => setView('side')}>Side by Side</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="stage-card">
          <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Original</strong></div>
          <div style={{ padding: 12 }}>
            <textarea className="textarea-field" dir="auto" style={{ minHeight: 170, fontFamily: 'var(--font-mono)', fontSize: 13 }} value={left} onChange={(e) => setLeft(e.target.value)} />
          </div>
        </div>
        <div className="stage-card">
          <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Modified</strong></div>
          <div style={{ padding: 12 }}>
            <textarea className="textarea-field" dir="auto" style={{ minHeight: 170, fontFamily: 'var(--font-mono)', fontSize: 13 }} value={right} onChange={(e) => setRight(e.target.value)} />
          </div>
        </div>
      </div>

      {res?.ok && (
        <div className="stage-card">
          <div className="stage-toolbar">
            <strong style={{ fontSize: 13 }}>Differences</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className="badge badge-success">+{res.added} added</span>
              <span className="badge badge-danger">-{res.removed} removed</span>
            </div>
          </div>
          {view === 'inline' ? (
            <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 13, whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
              {res.parts.map((p, i) => (
                <span
                  key={i}
                  style={{
                    background: p.added ? 'var(--success-soft)' : p.removed ? 'var(--danger-soft)' : 'transparent',
                    color: p.added ? 'var(--success)' : p.removed ? 'var(--danger)' : 'var(--text)',
                    textDecoration: p.removed ? 'line-through' : 'none',
                  }}
                >
                  {p.value}
                </span>
              ))}
            </pre>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--border)' }}>
              <pre style={{ margin: 0, padding: 14, fontFamily: 'var(--font-mono)', fontSize: 13, whiteSpace: 'pre-wrap', borderRight: '1px solid var(--border)' }}>
                {res.parts.filter((p) => !p.added).map((p, i) => (
                  <span key={i} style={{ background: p.removed ? 'var(--danger-soft)' : 'transparent', color: p.removed ? 'var(--danger)' : 'var(--text)' }}>{p.value}</span>
                ))}
              </pre>
              <pre style={{ margin: 0, padding: 14, fontFamily: 'var(--font-mono)', fontSize: 13, whiteSpace: 'pre-wrap' }}>
                {res.parts.filter((p) => !p.removed).map((p, i) => (
                  <span key={i} style={{ background: p.added ? 'var(--success-soft)' : 'transparent', color: p.added ? 'var(--success)' : 'var(--text)' }}>{p.value}</span>
                ))}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// 3. Lorem Ipsum Generator
export function LoremWorkspace({ tool }) {
  const [mode, setMode] = useState('paragraphs');
  const [count, setCount] = useState(3);
  const [output, setOutput] = useState('');

  const run = async () => {
    const r = await runTextTool(tool.id, '', { mode, count });
    if (r.ok) setOutput(r.output);
  };

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, count]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Generated Placeholder Text</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={run}><RefreshCw size={14} /> Regenerate</button>
            <CopyBtn text={output} />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([output], { type: 'text/plain' }), 'lorem-ipsum.txt')}>
              <Download size={14} /> Save
            </button>
          </div>
        </div>
        <div style={{ padding: 14 }}>
          <textarea className="textarea-field" readOnly style={{ minHeight: 280 }} value={output} />
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <span className="control-label">Generate</span>
          <div className="segmented">
            {[['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words']].map(([id, label]) => (
              <button key={id} type="button" className={mode === id ? 'active' : ''} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="lorem-cnt">Count (1–100)</label>
          <input id="lorem-cnt" type="number" min={1} max={100} className="input-field" value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} />
        </div>
      </aside>
    </div>
  );
}

// 4. Keyword Density Checker
export function KeywordsWorkspace({ tool }) {
  const [text, setText] = useState(tool.sample);
  const [ngramSize, setNgramSize] = useState(1);
  const [excludeStopWords, setExcludeStopWords] = useState(true);
  const [res, setRes] = useState(null);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      const r = await runTextTool(tool.id, text, { ngramSize, excludeStopWords });
      if (active) setRes(r);
    }, 100);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [text, ngramSize, excludeStopWords, tool.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
          <div className="segmented" style={{ width: 280 }}>
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" className={ngramSize === n ? 'active' : ''} onClick={() => setNgramSize(n)}>
                {n}-word
              </button>
            ))}
          </div>
          <label className="checkbox-row" style={{ minHeight: 38, padding: 0 }}>
            <input type="checkbox" checked={excludeStopWords} onChange={(e) => setExcludeStopWords(e.target.checked)} />
            <span>Exclude stop words</span>
          </label>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!res?.items?.length}
          onClick={() => downloadBlob(new Blob([res.csv], { type: 'text/csv' }), 'keyword-density.csv')}
        >
          <Download size={14} /> Export CSV
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="stage-card">
          <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Text ({res?.totalWords || 0} words)</strong></div>
          <div style={{ padding: 14 }}>
            <textarea className="textarea-field" dir="auto" style={{ minHeight: 280 }} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
        <div className="stage-card" style={{ overflowX: 'auto' }}>
          <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Top Phrases ({res?.items?.length || 0})</strong></div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '10px 14px' }}>Phrase</th>
                <th style={{ padding: '10px 14px' }}>Count</th>
                <th style={{ padding: '10px 14px' }}>Density</th>
              </tr>
            </thead>
            <tbody>
              {(res?.items || []).slice(0, 25).map((it) => (
                <tr key={it.phrase} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 14px', fontWeight: 500 }}>{it.phrase}</td>
                  <td style={{ padding: '8px 14px', fontFamily: 'var(--font-mono)' }}>{it.count}</td>
                  <td style={{ padding: '8px 14px', fontFamily: 'var(--font-mono)' }}>{it.density}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 5. Reading Time Calculator
export function ReadingTimeWorkspace({ tool }) {
  const [text, setText] = useState(tool.sample);
  const [wpm, setWpm] = useState(225);
  const [speakingWpm, setSpeakingWpm] = useState(140);
  const [res, setRes] = useState(null);

  useEffect(() => {
    runTextTool(tool.id, text, { wpm, speakingWpm }).then(setRes);
  }, [text, wpm, speakingWpm, tool.id]);

  return (
    <div className="workspace-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="stage-card">
          <div className="stats-strip" style={{ borderTop: 0 }}>
            <div className="stat-item"><span className="stat-label">Reading Time</span><span className="stat-val">{res?.readingTime || '0 sec'}</span></div>
            <div className="stat-item"><span className="stat-label">Speaking Time</span><span className="stat-val">{res?.speakingTime || '0 sec'}</span></div>
            <div className="stat-item"><span className="stat-label">Words</span><span className="stat-val">{res?.words || 0}</span></div>
          </div>
        </div>
        <div className="stage-card" style={{ padding: 14 }}>
          <textarea className="textarea-field" dir="auto" style={{ minHeight: 240 }} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </div>
      <aside className="controls-panel">
        <div className="control-group">
          <label className="control-label" htmlFor="rt-wpm"><span>Reading speed (WPM)</span><span className="control-value">{wpm}</span></label>
          <input id="rt-wpm" type="range" className="range-input" min={100} max={500} step={5} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="rt-swpm"><span>Speaking speed (WPM)</span><span className="control-value">{speakingWpm}</span></label>
          <input id="rt-swpm" type="range" className="range-input" min={80} max={260} step={5} value={speakingWpm} onChange={(e) => setSpeakingWpm(Number(e.target.value))} />
        </div>
      </aside>
    </div>
  );
}

// 6. Markdown to HTML (marked + DOMPurify)
export function MarkdownWorkspace({ tool }) {
  const [input, setInput] = useState(tool.sample);
  const [view, setView] = useState('preview');
  const [html, setHtml] = useState('');

  useEffect(() => {
    let active = true;
    runTextTool(tool.id, input).then((r) => {
      if (active && r.ok) setHtml(r.html);
    });
    return () => {
      active = false;
    };
  }, [input, tool.id]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Markdown</strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInput('')} disabled={!input}>Clear</button>
        </div>
        <div style={{ padding: 14 }}>
          <textarea className="textarea-field" style={{ minHeight: 320, fontFamily: 'var(--font-mono)', fontSize: 13 }} value={input} onChange={(e) => setInput(e.target.value)} />
        </div>
      </div>

      <div className="stage-card">
        <div className="stage-toolbar">
          <div className="segmented" style={{ width: 170 }}>
            <button type="button" className={view === 'preview' ? 'active' : ''} onClick={() => setView('preview')}>Preview</button>
            <button type="button" className={view === 'source' ? 'active' : ''} onClick={() => setView('source')}>HTML</button>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <CopyBtn text={html} />
            <button type="button" className="btn btn-primary btn-sm" disabled={!html} onClick={() => downloadBlob(new Blob([html], { type: 'text/html' }), 'converted.html')}>
              <Download size={14} /> Save
            </button>
          </div>
        </div>
        <div style={{ padding: 16 }}>
          {view === 'preview' ? (
            <div
              className="prose"
              style={{ minHeight: 300, border: '1px solid var(--border)', borderRadius: 10, padding: 16, background: 'var(--bg-subtle)' }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <textarea className="textarea-field" readOnly style={{ minHeight: 320, fontFamily: 'var(--font-mono)', fontSize: 13, background: 'var(--bg-subtle)' }} value={html} />
          )}
        </div>
      </div>
    </div>
  );
}
