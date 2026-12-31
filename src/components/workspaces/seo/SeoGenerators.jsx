import { useState, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import { Copy, Check, Download, Plus, Trash2, Upload, AlertTriangle, RotateCcw } from 'lucide-react';
import {
  analyzeMetaTitle,
  analyzeMetaDescription,
  generateMetaTags,
  generateRobotsTxt,
  testRobotsPath,
  generateSitemaps,
  buildSchemaJsonLd,
  buildUtmUrl,
  encodePngsToIco,
} from '../../../engines/seo/seoGenerators';
import { buildZipBlob } from '../../../engines/pdf/pdfUtils';
import { downloadBlob } from '../../../utils/format';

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

// 1. Meta Title Checker
export function MetaTitleWorkspace() {
  const [title, setTitle] = useState('WESTMERE TOOLS — Powerful tools. Simplified workflows.');
  const [keyword, setKeyword] = useState('tools');
  const res = analyzeMetaTitle(title, keyword);
  const badgeCls = res.status === 'good' ? 'badge-success' : res.status === 'empty' ? '' : 'badge-warning';

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Title Guidance</strong>
          <span className={`badge ${badgeCls}`}>{res.status}</span>
        </div>
        <div className="stats-strip" style={{ borderTop: 0 }}>
          <div className="stat-item"><span className="stat-label">Characters</span><span className="stat-val">{res.chars}</span></div>
          <div className="stat-item"><span className="stat-label">Est. Width</span><span className="stat-val">{res.px} px</span></div>
          <div className="stat-item"><span className="stat-label">Guide</span><span className="stat-val" style={{ fontSize: 13 }}>{res.guideChars} / {res.guidePx}</span></div>
          {res.hasKeyword !== null && (
            <div className="stat-item"><span className="stat-label">Keyword</span><span className="stat-val">{res.hasKeyword ? 'Found' : 'Missing'}</span></div>
          )}
        </div>
        <div style={{ padding: 20, borderTop: '1px solid var(--border)', background: '#FFFFFF', color: '#1A0DAB' }}>
          <div style={{ fontSize: 11, color: '#5F6368', marginBottom: 4 }}>Preview (~600px width)</div>
          <div style={{ fontSize: 20, fontFamily: 'Arial, sans-serif', maxWidth: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title || 'Your page title appears here'}
          </div>
        </div>
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="mt-in">Page title</label><input id="mt-in" className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="mt-kw">Target keyword (optional)</label><input id="mt-kw" className="input-field" value={keyword} onChange={(e) => setKeyword(e.target.value)} /></div>
        <span className="control-hint">Length limits are guidance, not strict search engine rules.</span>
      </aside>
    </div>
  );
}

// 2. Meta Description Checker
export function MetaDescWorkspace() {
  const [desc, setDesc] = useState('Explore focused browser studios for Image, PDF, Developer, Text, SEO, and Business tools. Fast, private, and free to use right in your browser.');
  const [keyword, setKeyword] = useState('browser');
  const res = analyzeMetaDescription(desc, keyword);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Description Guidance</strong>
          <span className={`badge ${res.status === 'good' ? 'badge-success' : 'badge-warning'}`}>{res.status}</span>
        </div>
        <div className="stats-strip" style={{ borderTop: 0 }}>
          <div className="stat-item"><span className="stat-label">Characters</span><span className="stat-val">{res.chars}</span></div>
          <div className="stat-item"><span className="stat-label">Est. Width</span><span className="stat-val">{res.px} px</span></div>
          <div className="stat-item"><span className="stat-label">CTA Hint</span><span className="stat-val">{res.hasCta ? 'Detected' : 'Consider adding'}</span></div>
          {res.hasKeyword !== null && <div className="stat-item"><span className="stat-label">Keyword</span><span className="stat-val">{res.hasKeyword ? 'Found' : 'Missing'}</span></div>}
        </div>
        <div style={{ padding: 20, borderTop: '1px solid var(--border)', background: '#FFFFFF', color: '#4D5156', fontFamily: 'Arial, sans-serif', fontSize: 14, lineHeight: 1.5, maxWidth: 600 }}>
          {desc || 'Your meta description preview appears here.'}
        </div>
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="md-in">Meta description</label><textarea id="md-in" className="textarea-field" value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="md-kw">Target keyword</label><input id="md-kw" className="input-field" value={keyword} onChange={(e) => setKeyword(e.target.value)} /></div>
      </aside>
    </div>
  );
}

// 3. SERP Preview
export function SerpPreviewWorkspace() {
  const [title, setTitle] = useState('WESTMERE TOOLS — Powerful tools. Simplified workflows.');
  const [url, setUrl] = useState('https://westmeretools.example/seo-tools/serp-preview');
  const [desc, setDesc] = useState('Preview desktop and mobile search snippets with URL breadcrumbs and guidance indicators.');
  const [device, setDevice] = useState('desktop');

  let breadcrumb = url;
  try {
    const u = new URL(url);
    breadcrumb = `${u.origin}${u.pathname.split('/').filter(Boolean).map((p) => ` › ${p}`).join('')}`;
  } catch {}

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <div className="segmented" style={{ width: 220 }}>
            <button type="button" className={device === 'desktop' ? 'active' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
            <button type="button" className={device === 'mobile' ? 'active' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
          </div>
          <span className="badge">Preview only</span>
        </div>
        <div style={{ padding: 24, background: '#FFFFFF', fontFamily: 'Arial, sans-serif' }}>
          <div style={{ maxWidth: device === 'mobile' ? 360 : 600 }}>
            <div style={{ fontSize: 12, color: '#202124', marginBottom: 4 }}>{breadcrumb}</div>
            <div style={{ fontSize: device === 'mobile' ? 18 : 20, color: '#1A0DAB', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {title}
            </div>
            <div style={{ fontSize: 14, color: '#4D5156', lineHeight: 1.5 }}>{desc}</div>
          </div>
        </div>
        <div style={{ padding: '10px 16px', fontSize: 12.5, color: 'var(--text-muted)', borderTop: '1px solid var(--border)' }}>
          Google and other search engines may rewrite titles and snippets dynamically.
        </div>
      </div>
      <aside className="controls-panel">
        <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
        <input className="input-field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/path" />
        <textarea className="textarea-field" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" />
      </aside>
    </div>
  );
}

// 4. Meta Tag Generator
export function MetaTagWorkspace() {
  const [opts, setOpts] = useState({
    title: 'WESTMERE TOOLS',
    description: 'Powerful tools. Simplified workflows.',
    robots: 'index, follow',
    viewport: 'width=device-width, initial-scale=1.0',
    canonical: 'https://westmeretools.example/',
    ogImage: 'https://westmeretools.example/og.png',
    twitterCard: 'summary_large_image',
  });
  const code = generateMetaTags(opts);
  const upd = (p) => setOpts((prev) => ({ ...prev, ...p }));

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Generated HTML Meta Tags (escaped)</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <CopyBtn text={code} />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([code], { type: 'text/html' }), 'meta-tags.html')}><Download size={14} /> Save</button>
          </div>
        </div>
        <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 12.5, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>{code}</pre>
      </div>
      <aside className="controls-panel">
        {['title', 'description', 'canonical', 'robots', 'viewport', 'ogImage'].map((k) => (
          <div key={k} className="control-group">
            <label className="control-label" htmlFor={`mtg-${k}`}>{k}</label>
            <input id={`mtg-${k}`} className="input-field" value={opts[k]} onChange={(e) => upd({ [k]: e.target.value })} />
          </div>
        ))}
      </aside>
    </div>
  );
}

// 5. Robots.txt Generator + Path Tester
export function RobotsWorkspace() {
  const [disallowText, setDisallowText] = useState('/admin/\n/private/');
  const [allowText, setAllowText] = useState('/');
  const [sitemap, setSitemap] = useState('https://example.com/sitemap.xml');
  const [testPath, setTestPath] = useState('/admin/x');

  const generated = generateRobotsTxt({
    groups: [{
      userAgent: '*',
      allow: allowText.split('\n'),
      disallow: disallowText.split('\n'),
    }],
    sitemap,
  });
  const testRes = testRobotsPath(generated.text, testPath, '*');

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>robots.txt</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <CopyBtn text={generated.text} />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([generated.text], { type: 'text/plain' }), 'robots.txt')}><Download size={14} /> Save</button>
          </div>
        </div>
        {generated.blocksEntireSite && (
          <div className="alert alert-danger" style={{ margin: 14 }}>
            <AlertTriangle size={16} /> <span>Warning: <code>Disallow: /</code> blocks the entire website from crawlers.</span>
          </div>
        )}
        <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 13 }}>{generated.text}</pre>
        <div style={{ padding: 16, borderTop: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <input className="input-field" style={{ flex: 1, minWidth: 160, fontFamily: 'var(--font-mono)' }} value={testPath} onChange={(e) => setTestPath(e.target.value)} placeholder="/path/to/test" />
          <span className={`badge ${testRes.allowed ? 'badge-success' : 'badge-danger'}`}>
            {testRes.allowed ? 'Allowed' : 'Blocked'} — {testRes.matchedRule}
          </span>
        </div>
      </div>

      <aside className="controls-panel">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setAllowText('/'); setDisallowText(''); }}>Allow all</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setAllowText('/'); setDisallowText('/admin/\n/api/'); }}>Standard</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => { setAllowText(''); setDisallowText('/'); }}>Block all</button>
        </div>
        <div className="control-group"><label className="control-label">Allow (one per line)</label><textarea className="textarea-field" style={{ fontFamily: 'var(--font-mono)' }} value={allowText} onChange={(e) => setAllowText(e.target.value)} /></div>
        <div className="control-group"><label className="control-label">Disallow (one per line)</label><textarea className="textarea-field" style={{ fontFamily: 'var(--font-mono)' }} value={disallowText} onChange={(e) => setDisallowText(e.target.value)} /></div>
        <div className="control-group"><label className="control-label">Sitemap URL</label><input className="input-field" value={sitemap} onChange={(e) => setSitemap(e.target.value)} /></div>
      </aside>
    </div>
  );
}

// 6. Sitemap Generator
export function SitemapWorkspace() {
  const fileRef = useRef(null);
  const [raw, setRaw] = useState('https://example.com/\nhttps://example.com/about\nhttps://example.com/search?a=1&b=2');
  const [lastmod, setLastmod] = useState(new Date().toISOString().slice(0, 10));
  const res = generateSitemaps(raw, { lastmod });

  const handleDownload = () => {
    if (!res.ok) return;
    if (res.files.length === 1) {
      downloadBlob(new Blob([res.files[0].content], { type: 'application/xml' }), res.files[0].name);
      return;
    }
    const entries = res.files.map((f) => ({ name: f.name, bytes: new TextEncoder().encode(f.content) }));
    if (res.indexXml) entries.push({ name: 'sitemap_index.xml', bytes: new TextEncoder().encode(res.indexXml) });
    downloadBlob(buildZipBlob(entries), 'sitemaps.zip');
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>{res.ok ? `${res.totalUrls} URLs · ${res.files.length} file(s)` : 'Sitemap XML'}</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <input ref={fileRef} type="file" accept=".csv,.txt" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setRaw(await f.text()); e.target.value = ''; }} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Import CSV</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={!res.ok} onClick={handleDownload}><Download size={14} /> Download</button>
          </div>
        </div>
        {!res.ok ? (
          <div style={{ padding: 16 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 12, maxHeight: 360, overflow: 'auto' }}>
            {res.files[0].content.slice(0, 12000)}
          </pre>
        )}
      </div>
      <aside className="controls-panel">
        <div className="alert alert-info" style={{ fontSize: 12 }}>Does not crawl websites. Auto-splits at 50,000 URLs or 50 MB with a sitemap index.</div>
        <textarea className="textarea-field" style={{ minHeight: 200, fontFamily: 'var(--font-mono)', fontSize: 12.5 }} value={raw} onChange={(e) => setRaw(e.target.value)} />
        <div className="control-group"><label className="control-label">lastmod</label><input type="date" className="input-field" value={lastmod} onChange={(e) => setLastmod(e.target.value)} /></div>
      </aside>
    </div>
  );
}

// 7. Schema JSON-LD Generator
export function SchemaWorkspace() {
  const [type, setType] = useState('Organization');
  const [fields, setFields] = useState({
    name: 'WESTMERE TOOLS',
    url: 'https://westmeretools.example',
    headline: 'Browser-First Utilities',
    author: 'Westmere Team',
    price: '49',
    currency: 'USD',
    address: '42 Marine Drive',
    startDate: '2026-12-31',
    location: 'Mumbai',
    faqs: [{ q: 'Is it free?', a: 'Yes.' }],
    items: [{ name: 'Home', url: 'https://westmeretools.example/' }],
  });
  const res = buildSchemaJsonLd(type, fields);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>JSON-LD Output (rich results not guaranteed)</strong>
          <CopyBtn text={res.scriptTag} />
        </div>
        {res.missing.length > 0 && (
          <div className="alert alert-warning" style={{ margin: 14 }}>Missing required: {res.missing.join(', ')}</div>
        )}
        <pre style={{ margin: 0, padding: 16, fontFamily: 'var(--font-mono)', fontSize: 12.5, overflow: 'auto', whiteSpace: 'pre-wrap' }}>{res.scriptTag}</pre>
      </div>
      <aside className="controls-panel">
        <select className="select-field" value={type} onChange={(e) => setType(e.target.value)}>
          {['Organization', 'LocalBusiness', 'Article', 'Product', 'FAQPage', 'BreadcrumbList', 'Event'].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        {['Organization', 'LocalBusiness', 'Product', 'Event'].includes(type) && (
          <input className="input-field" placeholder="Name" value={fields.name} onChange={(e) => setFields((p) => ({ ...p, name: e.target.value }))} />
        )}
        {['Organization', 'LocalBusiness'].includes(type) && (
          <input className="input-field" placeholder="URL" value={fields.url} onChange={(e) => setFields((p) => ({ ...p, url: e.target.value }))} />
        )}
        {type === 'LocalBusiness' && (
          <input className="input-field" placeholder="Street address" value={fields.address} onChange={(e) => setFields((p) => ({ ...p, address: e.target.value }))} />
        )}
        {type === 'Article' && (
          <>
            <input className="input-field" placeholder="Headline" value={fields.headline} onChange={(e) => setFields((p) => ({ ...p, headline: e.target.value }))} />
            <input className="input-field" placeholder="Author" value={fields.author} onChange={(e) => setFields((p) => ({ ...p, author: e.target.value }))} />
          </>
        )}
        {type === 'Product' && (
          <input className="input-field" placeholder="Price" value={fields.price} onChange={(e) => setFields((p) => ({ ...p, price: e.target.value }))} />
        )}
        {type === 'Event' && (
          <>
            <input type="date" className="input-field" value={fields.startDate} onChange={(e) => setFields((p) => ({ ...p, startDate: e.target.value }))} />
            <input className="input-field" placeholder="Location" value={fields.location} onChange={(e) => setFields((p) => ({ ...p, location: e.target.value }))} />
          </>
        )}
        {type === 'FAQPage' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {fields.faqs.map((faq, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 8, border: '1px solid var(--border)', borderRadius: 6 }}>
                <input
                  className="input-field"
                  placeholder="Question"
                  value={faq.q}
                  onChange={(e) => setFields((p) => ({ ...p, faqs: p.faqs.map((f, i) => (i === idx ? { ...f, q: e.target.value } : f)) }))}
                />
                <input
                  className="input-field"
                  placeholder="Answer"
                  value={faq.a}
                  onChange={(e) => setFields((p) => ({ ...p, faqs: p.faqs.map((f, i) => (i === idx ? { ...f, a: e.target.value } : f)) }))}
                />
                {fields.faqs.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setFields((p) => ({ ...p, faqs: p.faqs.filter((_, i) => i !== idx) }))}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setFields((p) => ({ ...p, faqs: [...p.faqs, { q: '', a: '' }] }))}
            >
              <Plus size={14} /> Add Q&amp;A
            </button>
          </div>
        )}
        {type === 'BreadcrumbList' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {fields.items.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 8, border: '1px solid var(--border)', borderRadius: 6 }}>
                <input
                  className="input-field"
                  placeholder="Label"
                  value={item.name}
                  onChange={(e) => setFields((p) => ({ ...p, items: p.items.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)) }))}
                />
                <input
                  className="input-field"
                  placeholder="https://example.com/page"
                  value={item.url}
                  onChange={(e) => setFields((p) => ({ ...p, items: p.items.map((it, i) => (i === idx ? { ...it, url: e.target.value } : it)) }))}
                />
                {fields.items.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setFields((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setFields((p) => ({ ...p, items: [...p.items, { name: '', url: '' }] }))}
            >
              <Plus size={14} /> Add item
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

// 8. Open Graph Generator
export function OpenGraphWorkspace() {
  const [title, setTitle] = useState('WESTMERE TOOLS');
  const [desc, setDesc] = useState('Powerful tools. Simplified workflows.');
  const [url, setUrl] = useState('https://westmeretools.example');
  const [imageUrl, setImageUrl] = useState('');
  const [localPreview, setLocalPreview] = useState('');
  const [platform, setPlatform] = useState('facebook');
  const fileRef = useRef(null);
  const previewRef = useRef('');

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const handleFile = (f) => {
    if (!f) return;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const next = URL.createObjectURL(f);
    previewRef.current = next;
    setLocalPreview(next);
  };

  const tags = generateMetaTags({ title, description: desc, canonical: url, ogImage: imageUrl || 'https://example.com/og-image.png' });
  const shownImg = localPreview || imageUrl;
  let host = 'westmeretools.example';
  try { host = new URL(url).host; } catch {}

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="segmented" style={{ maxWidth: 320 }}>
          <button type="button" className={platform === 'facebook' ? 'active' : ''} onClick={() => setPlatform('facebook')}>Facebook</button>
          <button type="button" className={platform === 'linkedin' ? 'active' : ''} onClick={() => setPlatform('linkedin')}>LinkedIn</button>
          <button type="button" className={platform === 'x' ? 'active' : ''} onClick={() => setPlatform('x')}>X / Twitter</button>
        </div>
        {localPreview && (
          <div className="alert alert-warning" style={{ fontSize: 12.5 }}>
            Uploaded image is for preview only — live <code>og:image</code> tags require a public HTTPS URL.
          </div>
        )}
        <div style={{ maxWidth: platform === 'x' ? 500 : 480, border: '1px solid var(--border-strong)', borderRadius: platform === 'x' ? 14 : 6, overflow: 'hidden', background: platform === 'facebook' ? '#F0F2F5' : '#FFFFFF', color: '#111' }}>
          {shownImg ? (
            <img src={shownImg} alt="OG preview" style={{ width: '100%', height: 220, objectFit: 'cover', display: 'block' }} />
          ) : (
            <div style={{ width: '100%', height: 180, background: '#0B1F3A', color: '#F5F1E8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
              1200 × 630 Preview
            </div>
          )}
          <div style={{ padding: platform === 'linkedin' ? 14 : 12 }}>
            {platform === 'facebook' && <div style={{ fontSize: 11, color: '#65676B', textTransform: 'uppercase', marginBottom: 2 }}>{host}</div>}
            <div style={{ fontWeight: 700, fontSize: platform === 'linkedin' ? 14 : 15 }}>{title}</div>
            {platform !== 'linkedin' && <div style={{ fontSize: 13, color: '#4B5563', marginTop: 2 }}>{desc}</div>}
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{platform === 'facebook' ? '' : host}</div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}><CopyBtn text={tags} label="Copy OG Tags" /></div>
        <pre style={{ margin: 0, padding: 12, background: 'var(--bg-subtle)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: 12, overflow: 'auto' }}>{tags}</pre>
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="og-title">Title</label><input id="og-title" className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="OG Title" /></div>
        <div className="control-group"><label className="control-label" htmlFor="og-desc">Description</label><textarea id="og-desc" className="textarea-field" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="OG Description" /></div>
        <div className="control-group"><label className="control-label" htmlFor="og-url">Page URL</label><input id="og-url" className="input-field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/page" /></div>
        <div className="control-group"><label className="control-label" htmlFor="og-img">Public image URL</label><input id="og-img" className="input-field" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://example.com/og.png" /></div>
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Preview local image</button>
      </aside>
    </div>
  );
}

// 9. UTM Builder (single + history + bulk CSV)
const UTM_KEY = 'westmere-utm-history-v1';
const SAMPLE_UTM_CSV = `url,source,medium,campaign,term,content
https://example.com/?a=1#x,google,cpc,sale,,
https://example.com/blog,newsletter,email,launch,tools,cta-top`;

export function UtmWorkspace() {
  const [mode, setMode] = useState('single');
  const [url, setUrl] = useState('https://example.com/?a=1#x');
  const [source, setSource] = useState('google');
  const [medium, setMedium] = useState('cpc');
  const [campaign, setCampaign] = useState('sale');
  const [term, setTerm] = useState('');
  const [content, setContent] = useState('');
  const [csvInput, setCsvInput] = useState(SAMPLE_UTM_CSV);
  const csvFileRef = useRef(null);
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(UTM_KEY) || '[]'); } catch { return []; }
  });

  const res = buildUtmUrl(url, { source, medium, campaign, term, content });

  const saveHistory = () => {
    if (!res.ok) return;
    const next = [res.url, ...history.filter((u) => u !== res.url)].slice(0, 15);
    setHistory(next);
    try { localStorage.setItem(UTM_KEY, JSON.stringify(next)); } catch {}
  };

  const resetForm = () => {
    setUrl('https://example.com/?a=1#x');
    setSource('google');
    setMedium('cpc');
    setCampaign('sale');
    setTerm('');
    setContent('');
  };

  const bulkRows = (() => {
    if (mode !== 'bulk') return [];
    const parsed = Papa.parse(csvInput.trim(), { header: true, skipEmptyLines: true });
    return (parsed.data || []).map((row) => {
      const r = buildUtmUrl(row.url || row.URL || '', {
        source: row.source || row.utm_source || '',
        medium: row.medium || row.utm_medium || '',
        campaign: row.campaign || row.utm_campaign || '',
        term: row.term || row.utm_term || '',
        content: row.content || row.utm_content || '',
      });
      return { input: row.url || row.URL || '', ...r };
    });
  })();

  const exportBulkCsv = () => {
    const out = Papa.unparse(
      bulkRows.map((r) => ({
        input_url: r.input,
        tagged_url: r.ok ? r.url : '',
        error: r.ok ? '' : r.error,
      }))
    );
    downloadBlob(new Blob([out], { type: 'text/csv;charset=utf-8' }), 'utm-bulk-links.csv');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="segmented" style={{ maxWidth: 260 }}>
        <button type="button" className={mode === 'single' ? 'active' : ''} onClick={() => setMode('single')}>Single URL</button>
        <button type="button" className={mode === 'bulk' ? 'active' : ''} onClick={() => setMode('bulk')}>Bulk CSV</button>
      </div>

      {mode === 'bulk' ? (
        <div className="workspace-grid">
          <div className="stage-card">
            <div className="stage-toolbar">
              <strong style={{ fontSize: 13 }}>Bulk Output ({bulkRows.length} rows)</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  ref={csvFileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setCsvInput(await f.text());
                    e.target.value = '';
                  }}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => csvFileRef.current?.click()}><Upload size={14} /> Import CSV</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={!bulkRows.length} onClick={exportBulkCsv}><Download size={14} /> Export CSV</button>
              </div>
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
              {bulkRows.map((r, i) => (
                <div key={i} style={{ fontSize: 12, fontFamily: 'var(--font-mono)', wordBreak: 'break-all', padding: 10, borderRadius: 6, border: '1px solid var(--border)', background: r.ok ? 'var(--bg-subtle)' : 'var(--bg)' }}>
                  {r.ok ? r.url : <span style={{ color: 'var(--danger)' }}>Row {i + 1}: {r.error}</span>}
                </div>
              ))}
            </div>
          </div>
          <aside className="controls-panel">
            <label className="control-label" htmlFor="utm-bulk-csv">CSV columns: url,source,medium,campaign,term,content</label>
            <textarea id="utm-bulk-csv" className="textarea-field" style={{ minHeight: 200, fontFamily: 'var(--font-mono)', fontSize: 12 }} value={csvInput} onChange={(e) => setCsvInput(e.target.value)} />
          </aside>
        </div>
      ) : (
        <div className="workspace-grid">
          <div className="stage-card">
            <div className="stage-toolbar">
              <strong style={{ fontSize: 13 }}>Tagged URL</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetForm}><RotateCcw size={13} /> Reset</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={!res.ok} onClick={saveHistory}><Plus size={14} /> Save</button>
                <CopyBtn text={res.ok ? res.url : ''} />
              </div>
            </div>
            <div style={{ padding: 16 }}>
              {!res.ok ? (
                <div className="alert alert-danger">{res.error}</div>
              ) : (
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, wordBreak: 'break-all', padding: 14, background: 'var(--bg-subtle)', borderRadius: 8 }}>
                  {res.url}
                </div>
              )}
            </div>
            {history.length > 0 && (
              <div style={{ padding: 16, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 12.5 }}>History ({history.length})</strong>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setHistory([]); localStorage.removeItem(UTM_KEY); }}><Trash2 size={13} /> Clear</button>
                </div>
                {history.map((h) => (
                  <div key={h} style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', wordBreak: 'break-all', color: 'var(--text-secondary)' }}>{h}</div>
                ))}
              </div>
            )}
          </div>
          <aside className="controls-panel">
            <input className="input-field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Destination URL" />
            <input className="input-field" value={source} onChange={(e) => setSource(e.target.value)} placeholder="utm_source (e.g. google)" />
            <input className="input-field" value={medium} onChange={(e) => setMedium(e.target.value)} placeholder="utm_medium (e.g. cpc)" />
            <input className="input-field" value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="utm_campaign (e.g. sale)" />
            <input className="input-field" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="utm_term (optional)" />
            <input className="input-field" value={content} onChange={(e) => setContent(e.target.value)} placeholder="utm_content (optional)" />
          </aside>
        </div>
      )}
    </div>
  );
}

// 10. Favicon Generator (text or image -> favicon.ico + PNGs + manifest + HTML ZIP)
export function FaviconWorkspace() {
  const [text, setText] = useState('W');
  const [bg, setBg] = useState('#0B1F3A');
  const [fg, setFg] = useState('#C9A24B');
  const [imgUrl, setImgUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const imgUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
    };
  }, []);

  const handleUpload = (f) => {
    if (!f) return;
    if (imgUrlRef.current) URL.revokeObjectURL(imgUrlRef.current);
    const next = URL.createObjectURL(f);
    imgUrlRef.current = next;
    setImgUrl(next);
  };

  const snippet = `<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">`;

  const renderSize = async (size) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (imgUrl) {
      const img = new Image();
      await new Promise((r) => { img.onload = r; img.src = imgUrl; });
      ctx.drawImage(img, 0, 0, size, size);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = fg;
      ctx.font = `800 ${Math.round(size * 0.62)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((text || 'W').slice(0, 2), size / 2, size / 2 + size * 0.04);
    }
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  };

  const downloadZip = async () => {
    setBusy(true);
    try {
      const sizes = [16, 32, 48, 180, 192, 512];
      const pngs = {};
      for (const s of sizes) pngs[s] = await renderSize(s);
      const ico = encodePngsToIco([
        { size: 16, bytes: pngs[16] },
        { size: 32, bytes: pngs[32] },
        { size: 48, bytes: pngs[48] },
      ]);
      const manifest = JSON.stringify({
        name: 'Website',
        icons: [
          { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      }, null, 2);

      const zip = buildZipBlob([
        { name: 'favicon.ico', bytes: ico },
        { name: 'favicon-16x16.png', bytes: pngs[16] },
        { name: 'favicon-32x32.png', bytes: pngs[32] },
        { name: 'favicon-48x48.png', bytes: pngs[48] },
        { name: 'apple-touch-icon.png', bytes: pngs[180] },
        { name: 'android-chrome-192x192.png', bytes: pngs[192] },
        { name: 'android-chrome-512x512.png', bytes: pngs[512] },
        { name: 'site.webmanifest', bytes: new TextEncoder().encode(manifest) },
        { name: 'head-snippet.html', bytes: new TextEncoder().encode(snippet) },
      ]);
      downloadBlob(zip, 'favicon-package.zip');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Favicon Preview &amp; Snippet</strong>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={downloadZip}>
            <Download size={14} /> {busy ? 'Building ZIP…' : 'Download Favicon ZIP'}
          </button>
        </div>
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          <div style={{ width: 96, height: 96, borderRadius: 18, background: bg, color: fg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 52, fontWeight: 800, overflow: 'hidden' }}>
            {imgUrl ? <img src={imgUrl} alt="Favicon" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (text || 'W').slice(0, 2)}
          </div>
          <pre style={{ margin: 0, width: '100%', padding: 12, background: 'var(--bg-subtle)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: 12, overflow: 'auto' }}>{snippet}</pre>
        </div>
      </div>
      <aside className="controls-panel">
        <input className="input-field" maxLength={2} value={text} onChange={(e) => { setImgUrl(''); setText(e.target.value); }} placeholder="Letter(s)" />
        <div className="control-row-2">
          <div className="control-group"><span className="control-label">Background</span><input type="color" className="color-swatch-input" value={bg} onChange={(e) => setBg(e.target.value)} /></div>
          <div className="control-group"><span className="control-label">Text</span><input type="color" className="color-swatch-input" value={fg} onChange={(e) => setFg(e.target.value)} /></div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { handleUpload(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Or upload square image</button>
      </aside>
    </div>
  );
}
