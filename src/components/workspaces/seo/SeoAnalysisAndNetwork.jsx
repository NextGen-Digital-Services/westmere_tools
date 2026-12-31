import { useState, useRef } from 'react';
import { Upload, Download, Search, ServerCrash } from 'lucide-react';
import { checkCanonical, checkLinksStatic, runSeoAudit } from '../../../engines/seo/htmlAnalysis';
import { DNS_RECORD_TYPES, dnsLookup, ipLookup } from '../../../engines/seo/networkTools';
import { REMOTE_CONTRACTS } from '../../../services/remote';
import { downloadBlob } from '../../../utils/format';

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <title>Westmere Tools — Fast Local Browser Utilities</title>
  <meta name="description" content="Explore free browser-based tools for Image, PDF, Developer, Text, SEO, and Business workflows without uploading files." />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="canonical" href="https://westmeretools.example/" />
  <meta property="og:title" content="Westmere Tools" />
  <meta property="og:image" content="https://westmeretools.example/og.png" />
</head>
<body>
  <h1>Westmere Tools</h1>
  <p>Private on-device browser tools for everyday work.</p>
  <a href="#top">Missing anchor</a>
  <a href="https://example.com">External link</a>
  <a href="#">Placeholder</a>
  <img src="/logo.png" alt="Logo" />
</body>
</html>`;

// 1. Canonical Checker
export function CanonicalWorkspace() {
  const [html, setHtml] = useState(SAMPLE_HTML);
  const [pageUrl, setPageUrl] = useState('https://westmeretools.example/');
  const fileRef = useRef(null);
  const res = checkCanonical(html, pageUrl);

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge">{res.count} canonical tag(s)</span>
          <span className="badge">{res.headCount} in &lt;head&gt;</span>
        </div>
        {res.issues.length === 0 ? (
          <div className="alert alert-success">Canonical tag looks valid.</div>
        ) : (
          res.issues.map((it, i) => (
            <div key={i} className={`alert ${it.severity === 'fail' ? 'alert-danger' : 'alert-warning'}`}>
              <span><strong>{it.message}</strong> — {it.fix}</span>
            </div>
          ))
        )}
        <textarea className="textarea-field" style={{ minHeight: 240, fontFamily: 'var(--font-mono)', fontSize: 12.5 }} value={html} onChange={(e) => setHtml(e.target.value)} />
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label">Expected page URL (optional)</label><input className="input-field" value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} /></div>
        <input ref={fileRef} type="file" accept=".html,.htm,text/html" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setHtml(await f.text()); e.target.value = ''; }} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload HTML</button>
        <span className="control-hint">Parsed safely via DOMParser. Scripts are never executed.</span>
      </aside>
    </div>
  );
}

// 2. Broken Link Checker (static HTML only — does NOT fetch external URLs)
export function BrokenLinksWorkspace() {
  const [html, setHtml] = useState(SAMPLE_HTML);
  const fileRef = useRef(null);
  const res = checkLinksStatic(html);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="alert alert-warning">
        <span><strong>External and live links are NOT verified</strong> (browsers cannot crawl third-party URLs). Only static HTML syntax, placeholders, and in-page anchors are checked.</span>
      </div>
      <div className="stage-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 13 }}>HTML Source (parsed safely via DOMParser)</strong>
          <div>
            <input ref={fileRef} type="file" accept=".html,.htm,text/html" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setHtml(await f.text()); e.target.value = ''; }} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload HTML</button>
          </div>
        </div>
        <textarea className="textarea-field" style={{ minHeight: 160, fontFamily: 'var(--font-mono)', fontSize: 12.5 }} value={html} onChange={(e) => setHtml(e.target.value)} />
      </div>
      <div className="stage-card" style={{ overflowX: 'auto' }}>
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>{res.total} links ({res.issues} issues, {res.warnings} warnings)</strong></div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
              <th style={{ padding: 10 }}>Href</th>
              <th style={{ padding: 10 }}>Status</th>
              <th style={{ padding: 10 }}>Note</th>
            </tr>
          </thead>
          <tbody>
            {res.links.map((l, i) => (
              <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: 10, fontFamily: 'var(--font-mono)', fontSize: 12 }}>{l.href || '(empty)'}</td>
                <td style={{ padding: 10 }}>
                  <span className={`badge ${l.status === 'ok' ? 'badge-success' : l.status === 'issue' ? 'badge-danger' : 'badge-warning'}`}>{l.status}</span>
                </td>
                <td style={{ padding: 10 }}>{l.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 3. SEO Audit
export function SeoAuditWorkspace() {
  const [html, setHtml] = useState(SAMPLE_HTML);
  const [pageUrl, setPageUrl] = useState('https://westmeretools.example/');
  const fileRef = useRef(null);
  const res = runSeoAudit(html, pageUrl);

  const exportCsv = () => {
    const csv = ['Check,Status,Detail,Fix', ...res.findings.map((f) => `"${f.check}",${f.status},"${f.detail.replace(/"/g, '""')}","${f.fix.replace(/"/g, '""')}"`)].join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv' }), 'seo-audit.csv');
  };

  const exportPdf = async () => {
    const { PDFDocument, StandardFonts } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const addPage = () => doc.addPage([595, 842]);
    let page = addPage();
    let y = 795;
    const drawWrapped = (text, size = 10, maxChars = 90) => {
      const safe = String(text).replace(/[^\x20-\x7E]/g, ' ');
      const words = safe.split(' ');
      let line = '';
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (next.length > maxChars && line) {
          if (y < 50) { page = addPage(); y = 795; }
          page.drawText(line, { x: 40, y, size, font });
          y -= size + 5;
          line = w;
        } else {
          line = next;
        }
      }
      if (line) {
        if (y < 50) { page = addPage(); y = 795; }
        page.drawText(line, { x: 40, y, size, font });
        y -= size + 5;
      }
    };
    drawWrapped(`SEO Audit Report - Score: ${res.score}/100`, 16, 60);
    y -= 6;
    drawWrapped(`Formula: ${res.formula}`, 9, 95);
    y -= 8;
    for (const f of res.findings) {
      drawWrapped(`[${f.status.toUpperCase()}] ${f.check}: ${f.detail}`, 10, 90);
      if (f.status !== 'pass') drawWrapped(`   Fix: ${f.fix}`, 9, 94);
      y -= 4;
    }
    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), 'seo-audit.pdf');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card">
        <div className="stats-strip" style={{ borderTop: 0 }}>
          <div className="stat-item"><span className="stat-label">On-Page Score</span><span className="stat-val good">{res.score}/100</span></div>
          <div className="stat-item"><span className="stat-label">Word Count</span><span className="stat-val">{res.wordCount}</span></div>
          <div className="stat-item"><span className="stat-label">Formula</span><span style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>{res.formula}</span></div>
        </div>
        <div className="stage-toolbar">
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Speed, indexing, and backlinks are NOT checked.</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}><Download size={14} /> CSV</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={exportPdf}><Download size={14} /> PDF</button>
          </div>
        </div>
      </div>

      <div className="workspace-grid">
        <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {res.findings.map((f) => (
            <div key={f.check} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: 10, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{f.check} — <span style={{ fontWeight: 400 }}>{f.detail}</span></div>
                {f.status !== 'pass' && <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Fix: {f.fix}</div>}
              </div>
              <span className={`badge ${f.status === 'pass' ? 'badge-success' : f.status === 'warning' ? 'badge-warning' : 'badge-danger'}`} style={{ alignSelf: 'start' }}>{f.status}</span>
            </div>
          ))}
        </div>
        <aside className="controls-panel">
          <input className="input-field" value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} placeholder="Page URL (optional)" />
          <input ref={fileRef} type="file" accept=".html,.htm,text/html" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setHtml(await f.text()); e.target.value = ''; }} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload HTML</button>
          <textarea className="textarea-field" style={{ minHeight: 240, fontFamily: 'var(--font-mono)', fontSize: 12 }} value={html} onChange={(e) => setHtml(e.target.value)} />
        </aside>
      </div>
    </div>
  );
}

// 4. DNS Lookup (Cloudflare / Google DoH)
export function DnsLookupWorkspace() {
  const [domain, setDomain] = useState('example.com');
  const [recordType, setRecordType] = useState('A');
  const [provider, setProvider] = useState('cloudflare');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setRes(await dnsLookup(domain, recordType, { provider }));
    setBusy(false);
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16 }}>
        {!res ? (
          <p style={{ fontSize: 14 }}>Query will be sent to <strong>{provider === 'google' ? 'dns.google' : 'cloudflare-dns.com'}</strong>.</p>
        ) : !res.ok ? (
          <div className="alert alert-danger">{res.error}</div>
        ) : res.answers.length === 0 ? (
          <div className="alert alert-info">No {res.type} records returned for {res.domain}.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: 8 }}>Name</th>
                <th style={{ padding: 8 }}>TTL</th>
                <th style={{ padding: 8 }}>Data</th>
              </tr>
            </thead>
            <tbody>
              {res.answers.map((a, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)', fontFamily: 'var(--font-mono)' }}>
                  <td style={{ padding: 8 }}>{a.name}</td>
                  <td style={{ padding: 8 }}>{a.ttl}s</td>
                  <td style={{ padding: 8, wordBreak: 'break-all' }}>{a.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <aside className="controls-panel">
        <input className="input-field" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" />
        <select className="select-field" value={recordType} onChange={(e) => setRecordType(e.target.value)}>
          {DNS_RECORD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select-field" value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="cloudflare">Cloudflare DoH (cloudflare-dns.com)</option>
          <option value="google">Google DoH (dns.google)</option>
        </select>
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={run}><Search size={15} /> {busy ? 'Looking up…' : 'Lookup DNS'}</button>
      </aside>
    </div>
  );
}

// 5. IP Lookup (ipwho.is + local private detection)
export function IpLookupWorkspace() {
  const [ip, setIp] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setRes(await ipLookup(ip));
    setBusy(false);
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card" style={{ padding: 16 }}>
        {!res ? (
          <p style={{ fontSize: 14 }}>Public lookups query <strong>ipwho.is</strong> directly from your browser. Private ranges (e.g. 192.168.1.1) stay local.</p>
        ) : !res.ok ? (
          <div className="alert alert-danger">{res.error}</div>
        ) : res.isPrivate ? (
          <div className="alert alert-info">{res.message}</div>
        ) : (
          <div className="stats-strip" style={{ borderTop: 0, padding: 0 }}>
            <div className="stat-item"><span className="stat-label">IP</span><span className="stat-val" style={{ fontFamily: 'var(--font-mono)' }}>{res.ip}</span></div>
            <div className="stat-item"><span className="stat-label">Country</span><span className="stat-val">{res.country}</span></div>
            <div className="stat-item"><span className="stat-label">City / Region</span><span className="stat-val">{[res.city, res.region].filter(Boolean).join(', ')}</span></div>
            <div className="stat-item"><span className="stat-label">ISP</span><span className="stat-val" style={{ fontSize: 13 }}>{res.isp}</span></div>
            <div className="stat-item"><span className="stat-label">Timezone</span><span className="stat-val">{res.timezone}</span></div>
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <input className="input-field" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="Leave blank for your IP, or enter IP" />
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={run}><Search size={15} /> {busy ? 'Looking up…' : 'Lookup IP'}</button>
        <span className="control-hint">Service: ipwho.is. Location is approximate. Review ipwho.is terms before commercial use.</span>
      </aside>
    </div>
  );
}

// 6. Honest "Needs Backend" Workspace (Redirect Checker, Website Status, Website Screenshot)
export function NeedsBackendWorkspace({ tool }) {
  const [url, setUrl] = useState('https://example.com');
  const contract = REMOTE_CONTRACTS[tool.id];
  const valid = (() => {
    try {
      const u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  })();

  return (
    <div className="stage-card" style={{ padding: 24, maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <ServerCrash size={22} color="var(--warning)" aria-hidden="true" />
        <span className="badge badge-warning">Needs backend</span>
        <strong>{tool.name}</strong>
      </div>
      <p style={{ fontSize: 14 }}>{contract?.reason}</p>
      <div className="control-group">
        <label className="control-label" htmlFor="nb-url">Target URL (validated locally)</label>
        <input id="nb-url" className="input-field" value={url} onChange={(e) => setUrl(e.target.value)} />
        {!valid && <span style={{ color: 'var(--danger)', fontSize: 12.5 }}>Enter a valid http(s) URL.</span>}
      </div>
      <button type="button" className="btn btn-primary" disabled>
        Action disabled — connect backend endpoint first
      </button>
      {contract && (
        <pre style={{ margin: 0, padding: 14, background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: 12, overflow: 'auto' }}>
{`Contract: ${contract.endpoint}
Request:  ${JSON.stringify(contract.request)}
Response: ${JSON.stringify(contract.response)}`}
        </pre>
      )}
    </div>
  );
}
