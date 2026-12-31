import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { diffWords } from 'diff';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { Play, Square, RotateCcw, Copy, Check, Download, Trash2, KeyRound, Upload, AlertTriangle } from 'lucide-react';
import { generateText, getActiveAiConfig } from '../../../services/ai';
import {
  SUPPORTED_LANGUAGES,
  AD_PLATFORM_LIMITS,
  buildAiPrompt,
  chunkTextLossless,
  checkAdCopyLimits,
  parseAdCopyOutput,
  parseFaqPairs,
  normalizeHashtags,
  extractTextFromFile,
} from '../../../engines/ai/textPrompts';
import { safeJsonLdStringify } from '../../../engines/seo/seoGenerators';
import { downloadBlob } from '../../../utils/format';

const MAX_INPUT_CHARS = 60000;
const CHUNK_CHARS = 6000;

function historyKey(toolId) {
  return `westmere-ai-history-${toolId}`;
}

export function AiTextWorkspace({ tool }) {
  const cfg = getActiveAiConfig();
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [language, setLanguage] = useState('English');
  const [tone, setTone] = useState('Professional');
  const [length, setLength] = useState('Medium');
  const [extra, setExtra] = useState({
    format: 'bullets',
    recipient: '',
    keyword: '',
    productName: '',
    audience: '',
    platform: tool.id === 'ad-copy-generator' ? 'google_search' : 'Instagram',
    count: 15,
    mood: 'Friendly',
    cta: 'Share your thoughts',
    links: '',
    jobDetails: '',
    industry: '',
    style: 'Modern',
  });
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(historyKey(tool.id)) || '[]'); } catch { return []; }
  });

  const abortRef = useRef(null);
  const fileRef = useRef(null);
  const isRtl = SUPPORTED_LANGUAGES.find((l) => l.id === language)?.rtl;

  useEffect(() => () => abortRef.current?.abort(), []);

  const pushHistory = (text) => {
    if (!text.trim()) return;
    const next = [{ at: new Date().toISOString(), text: text.slice(0, 4000) }, ...history].slice(0, 10);
    setHistory(next);
    try { localStorage.setItem(historyKey(tool.id), JSON.stringify(next)); } catch {}
  };

  const handleGenerate = async () => {
    setError('');
    if (!input.trim()) {
      setError('Enter or upload content first.');
      return;
    }
    const active = getActiveAiConfig();
    if (!active.hasKey) {
      setError('No API key configured. Open API Key Settings to add your Gemini or OpenAI key.');
      return;
    }

    setBusy(true);
    setOutput('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let finalText = '';
      if (tool.id === 'ai-summarizer' && input.length > CHUNK_CHARS) {
        const chunks = chunkTextLossless(input, CHUNK_CHARS);
        const partials = [];
        for (let i = 0; i < chunks.length; i++) {
          setStatusMsg(`Summarizing chunk ${i + 1} of ${chunks.length}…`);
          const p = buildAiPrompt(tool.id, chunks[i], { language, tone, length, extra });
          const res = await generateText({
            ...p,
            signal: controller.signal,
            onChunk: (_d, full) => {
              setOutput([...partials, full].join('\n\n'));
            },
          });
          partials.push(res.text);
        }
        setStatusMsg('Combining chunk summaries…');
        const combined = buildAiPrompt(tool.id, partials.join('\n\n'), { language, tone, length, extra });
        const finalRes = await generateText({
          ...combined,
          signal: controller.signal,
          onChunk: (_d, full) => setOutput(full),
        });
        finalText = finalRes.text;
      } else {
        setStatusMsg(`Streaming from ${active.providerLabel}…`);
        const p = buildAiPrompt(tool.id, input, { language, tone, length, extra });
        const res = await generateText({
          ...p,
          signal: controller.signal,
          onChunk: (_d, full) => {
            setOutput(full);
          },
        });
        finalText = res.text;
      }

      if (tool.id === 'hashtag-generator') {
        const cleanTags = normalizeHashtags(finalText, Number(extra.count) || 15);
        finalText = cleanTags.length ? cleanTags.join(' ') : finalText;
      }
      setOutput(finalText);
      pushHistory(finalText);
      setStatusMsg('');
    } catch (err) {
      setError(err?.message || 'Generation failed.');
      setStatusMsg('');
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError('');
    try {
      const txt = await extractTextFromFile(f);
      setInput(txt.slice(0, MAX_INPUT_CHARS));
    } catch (err) {
      setError(err?.message || 'Could not read file.');
    }
  };

  const handleDownloadTxt = () => {
    downloadBlob(new Blob([output], { type: 'text/plain;charset=utf-8' }), `${tool.slug}.txt`);
  };

  const handleDownloadDocx = async () => {
    const doc = new Document({
      sections: [
        {
          children: output.split(/\r?\n/).map(
            (line) => new Paragraph({ children: [new TextRun(line)] })
          ),
        },
      ],
    });
    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, `${tool.slug}.docx`);
  };

  const adCheck =
    tool.id === 'ad-copy-generator' && output
      ? (() => {
          const parsed = parseAdCopyOutput(output);
          return checkAdCopyLimits(extra.platform, parsed.headline, parsed.body);
        })()
      : null;

  const faqSchema =
    tool.id === 'faq-generator' && output
      ? (() => {
          const pairs = parseFaqPairs(output);
          if (!pairs.length) return '';
          return `<script type="application/ld+json">\n${safeJsonLdStringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: pairs.map((p) => ({
              '@type': 'Question',
              name: p.q,
              acceptedAnswer: { '@type': 'Answer', text: p.a },
            })),
          })}\n</script>`;
        })()
      : '';

  const blogTitles =
    tool.id === 'blog-title-generator' && output
      ? output.split(/\r?\n/).map((l) => l.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean)
      : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!cfg.hasKey ? (
        <div className="alert alert-warning" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={16} /> No API key configured. Data stays on your device until you add your own key.
          </span>
          <Link to="/settings/api-keys" className="btn btn-primary btn-sm">Open API Key Settings</Link>
        </div>
      ) : (
        <div className="alert alert-info" style={{ fontSize: 13 }}>
          Provider receiving your text: <strong>{cfg.providerLabel}</strong> ({cfg.textModel || 'no text model selected'}).{' '}
          <Link to="/settings/api-keys" style={{ textDecoration: 'underline' }}>Change settings</Link>
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="workspace-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="stage-card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Input ({input.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars)</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                {(tool.id === 'ai-summarizer' || tool.id === 'meeting-summarizer') && (
                  <>
                    <input ref={fileRef} type="file" accept=".txt,.md,.docx,.pdf" className="sr-only" onChange={handleFileUpload} />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                      <Upload size={14} /> Upload TXT/DOCX/PDF
                    </button>
                  </>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setInput(''); setOutput(''); setError(''); }}>Clear</button>
              </div>
            </div>
            <textarea
              className="textarea-field"
              dir={isRtl ? 'rtl' : 'ltr'}
              maxLength={MAX_INPUT_CHARS}
              style={{ minHeight: 170 }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Paste content for ${tool.name}…`}
            />
          </div>

          <div className="stage-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="stage-toolbar" style={{ padding: 0, borderBottom: 0 }}>
              <strong style={{ fontSize: 13 }}>{statusMsg || 'Output (editable)'}</strong>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!output}
                  onClick={async () => {
                    await navigator.clipboard.writeText(output).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1400);
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={!output} onClick={handleDownloadTxt}><Download size={14} /> TXT</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={!output} onClick={handleDownloadDocx}><Download size={14} /> DOCX</button>
              </div>
            </div>

            {adCheck && (
              <div className={`alert ${adCheck.ok ? 'alert-success' : 'alert-danger'}`} style={{ fontSize: 12.5 }}>
                <span>
                  {adCheck.platform}: Headline {adCheck.headlineLength}/{adCheck.headlineLimit}
                  {adCheck.headlineOver ? ' (OVER LIMIT)' : ''} · Body {adCheck.bodyLength}/{adCheck.bodyLimit}
                  {adCheck.bodyOver ? ' (OVER LIMIT)' : ''}
                </span>
              </div>
            )}

            <textarea
              className="textarea-field"
              dir={isRtl ? 'rtl' : 'ltr'}
              style={{ minHeight: 200 }}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              placeholder="Generated output will stream here…"
            />

            {tool.id === 'grammar-checker' && output && input && (
              <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 12.5 }}>Highlighted Diff</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setInput(output)}>Accept changes</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOutput(input)}>Reject changes</button>
                  </div>
                </div>
                <div dir={isRtl ? 'rtl' : 'ltr'} style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                  {diffWords(input, output).map((part, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: part.added ? 'rgba(16,185,129,0.22)' : part.removed ? 'rgba(239,68,68,0.2)' : 'transparent',
                        textDecoration: part.removed ? 'line-through' : 'none',
                      }}
                    >
                      {part.value}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {blogTitles.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {blogTitles.map((t, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, padding: '4px 8px', background: 'var(--bg-subtle)', borderRadius: 6 }}>
                    <span>{t}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{Array.from(t).length} chars</span>
                  </div>
                ))}
              </div>
            )}

            {faqSchema && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: 12.5 }}>Optional FAQPage JSON-LD (safely escaped)</strong>
                <pre style={{ margin: 0, padding: 10, background: 'var(--bg-subtle)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: 11.5, overflow: 'auto', maxHeight: 200 }}>{faqSchema}</pre>
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div className="stage-card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ fontSize: 12.5 }}>Local History ({history.length})</strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setHistory([]); localStorage.removeItem(historyKey(tool.id)); }}>
                  <Trash2 size={13} /> Clear history
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400 }}
                    onClick={() => setOutput(h.text)}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                      {h.text.slice(0, 90)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="controls-panel">
          <div className="control-group">
            <label className="control-label" htmlFor="ai-lang">Language</label>
            <select id="ai-lang" className="select-field" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {SUPPORTED_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
          </div>
          <div className="control-group">
            <label className="control-label" htmlFor="ai-tone">Tone</label>
            <select id="ai-tone" className="select-field" value={tone} onChange={(e) => setTone(e.target.value)}>
              {['Professional', 'Friendly', 'Concise', 'Persuasive', 'Formal', 'Simple'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="control-group">
            <label className="control-label" htmlFor="ai-len">Length</label>
            <select id="ai-len" className="select-field" value={length} onChange={(e) => setLength(e.target.value)}>
              {['Short', 'Medium', 'Detailed'].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>

          {tool.id === 'ai-summarizer' && (
            <select className="select-field" value={extra.format} onChange={(e) => setExtra((p) => ({ ...p, format: e.target.value }))}>
              <option value="bullets">Bullet points</option>
              <option value="paragraph">Paragraph</option>
            </select>
          )}
          {tool.id === 'email-writer' && (
            <input className="input-field" placeholder="Recipient" value={extra.recipient} onChange={(e) => setExtra((p) => ({ ...p, recipient: e.target.value }))} />
          )}
          {tool.id === 'blog-title-generator' && (
            <input className="input-field" placeholder="Target keyword" value={extra.keyword} onChange={(e) => setExtra((p) => ({ ...p, keyword: e.target.value }))} />
          )}
          {tool.id === 'product-description-generator' && (
            <>
              <input className="input-field" placeholder="Product name" value={extra.productName} onChange={(e) => setExtra((p) => ({ ...p, productName: e.target.value }))} />
              <input className="input-field" placeholder="Target audience" value={extra.audience} onChange={(e) => setExtra((p) => ({ ...p, audience: e.target.value }))} />
            </>
          )}
          {(tool.id === 'hashtag-generator' || tool.id === 'caption-generator') && (
            <select className="select-field" value={extra.platform} onChange={(e) => setExtra((p) => ({ ...p, platform: e.target.value }))}>
              {['Instagram', 'YouTube', 'LinkedIn', 'X / Twitter', 'TikTok'].map((pl) => <option key={pl} value={pl}>{pl}</option>)}
            </select>
          )}
          {tool.id === 'hashtag-generator' && (
            <input type="number" min="3" max="30" className="input-field" value={extra.count} onChange={(e) => setExtra((p) => ({ ...p, count: e.target.value }))} />
          )}
          {tool.id === 'caption-generator' && (
            <input className="input-field" placeholder="Call to action" value={extra.cta} onChange={(e) => setExtra((p) => ({ ...p, cta: e.target.value }))} />
          )}
          {tool.id === 'youtube-description-generator' && (
            <input className="input-field" placeholder="Links (optional)" value={extra.links} onChange={(e) => setExtra((p) => ({ ...p, links: e.target.value }))} />
          )}
          {tool.id === 'cover-letter-generator' && (
            <textarea className="textarea-field" placeholder="Job role & details" value={extra.jobDetails} onChange={(e) => setExtra((p) => ({ ...p, jobDetails: e.target.value }))} />
          )}
          {tool.id === 'business-name-generator' && (
            <>
              <input className="input-field" placeholder="Industry" value={extra.industry} onChange={(e) => setExtra((p) => ({ ...p, industry: e.target.value }))} />
              <input className="input-field" placeholder="Style (Modern, Classic…)" value={extra.style} onChange={(e) => setExtra((p) => ({ ...p, style: e.target.value }))} />
            </>
          )}
          {tool.id === 'ad-copy-generator' && (
            <select className="select-field" value={extra.platform} onChange={(e) => setExtra((p) => ({ ...p, platform: e.target.value }))}>
              {Object.entries(AD_PLATFORM_LIMITS).map(([k, v]) => (
                <option key={k} value={k}>{v.label} ({v.headline}/{v.body})</option>
              ))}
            </select>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {!busy ? (
              <button type="button" className="btn btn-primary btn-block" onClick={handleGenerate}>
                <Play size={15} /> {output ? 'Regenerate' : 'Generate'}
              </button>
            ) : (
              <button type="button" className="btn btn-danger btn-block" onClick={() => abortRef.current?.abort()}>
                <Square size={15} /> Stop
              </button>
            )}
            {output && !busy && (
              <button type="button" className="btn btn-secondary btn-block" onClick={handleGenerate}>
                <RotateCcw size={15} /> Regenerate
              </button>
            )}
          </div>
          {tool.limitation && <span className="control-hint">{tool.limitation}</span>}
        </aside>
      </div>
    </div>
  );
}
