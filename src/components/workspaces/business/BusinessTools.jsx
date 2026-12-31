import { useState, useEffect, useRef } from 'react';
import { RefreshCw, Download, Plus, Trash2, Upload, ShieldAlert } from 'lucide-react';
import {
  CURRENCY_LIST,
  fetchExchangeRates,
  convertCurrencyAmount,
} from '../../../engines/business/currency';
import {
  buildUpiLink,
  validateBarcode,
  summarizeExpenses,
} from '../../../engines/business/calculators';
import { formatMoney, formatNumber } from '../../../engines/business/money';
import { downloadBlob } from '../../../utils/format';

// 1. Currency Converter (open.er-api.com + offline cache)
export function CurrencyWorkspace() {
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('INR');
  const [rates, setRates] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadRates = async () => {
    setLoading(true);
    const data = await fetchExchangeRates('USD');
    setRates(data);
    setLoading(false);
  };

  useEffect(() => {
    loadRates();
  }, []);

  const conv = rates?.ok ? convertCurrencyAmount(amount, from, to, rates) : null;

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Live Conversion</strong>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadRates} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> {loading ? 'Refreshing…' : 'Refresh rates'}
          </button>
        </div>
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {rates && !rates.ok && <div className="alert alert-danger">{rates.error}</div>}
          {rates?.warning && <div className="alert alert-warning">{rates.warning}</div>}
          {conv?.ok && (
            <>
              <div style={{ fontSize: '2.1rem', fontWeight: 800, color: 'var(--primary)' }}>
                {formatNumber(conv.result)} {to}
              </div>
              <p style={{ fontSize: 13.5, fontFamily: 'var(--font-mono)' }}>1 {from} = {conv.unitRate} {to}</p>
            </>
          )}
          {rates?.ok && (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              {rates.attribution} · Rate date: <strong>{rates.rateDate}</strong>
              {rates.offline && ' (Cached offline)'}
            </div>
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="cur-amt">Amount</label><input id="cur-amt" type="number" min={0} className="input-field" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div className="control-row-2">
          <div className="control-group">
            <label className="control-label" htmlFor="cur-from">From</label>
            <select id="cur-from" className="select-field" value={from} onChange={(e) => setFrom(e.target.value)}>
              {CURRENCY_LIST.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="control-group">
            <label className="control-label" htmlFor="cur-to">To</label>
            <select id="cur-to" className="select-field" value={to} onChange={(e) => setTo(e.target.value)}>
              {CURRENCY_LIST.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
      </aside>
    </div>
  );
}

// 2. Payment QR Generator (UPI)
export function UpiQrWorkspace() {
  const [upiId, setUpiId] = useState('merchant@okaxis');
  const [name, setName] = useState('Westmere Studio');
  const [amount, setAmount] = useState('500');
  const [note, setNote] = useState('Invoice payment');
  const [qrUrl, setQrUrl] = useState('');

  const built = buildUpiLink({ upiId, name, amount, note });

  useEffect(() => {
    let active = true;
    if (!built.ok) {
      setQrUrl('');
      return;
    }
    import('qrcode').then((QR) =>
      QR.toDataURL(built.uri, { width: 320, margin: 2, color: { dark: '#0B1F3A', light: '#FFFFFF' } })
    ).then((url) => active && setQrUrl(url));
    return () => {
      active = false;
    };
  }, [built.ok, built.uri]);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>UPI Payment QR</strong>
          <a href={qrUrl || undefined} download="upi-payment-qr.png" className={`btn btn-primary btn-sm ${!qrUrl ? 'disabled' : ''}`}>
            <Download size={14} /> Download PNG
          </a>
        </div>
        <div className="stage-canvas-area checkerboard" style={{ flexDirection: 'column', gap: 12 }}>
          {!built.ok ? (
            <div className="alert alert-danger">{built.error}</div>
          ) : qrUrl ? (
            <>
              <img src={qrUrl} alt="UPI QR code" style={{ borderRadius: 10 }} />
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)', wordBreak: 'break-all', textAlign: 'center', maxWidth: 420 }}>{built.uri}</div>
            </>
          ) : null}
          <div className="alert alert-warning" style={{ maxWidth: 420 }}>
            <ShieldAlert size={16} style={{ flexShrink: 0 }} />
            <span>Payment is <strong>not verified</strong> by this tool. Confirm received funds in your bank or UPI app.</span>
          </div>
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="upi-id">UPI ID</label><input id="upi-id" className="input-field" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@bank" /></div>
        <div className="control-group"><label className="control-label" htmlFor="upi-name">Payee name</label><input id="upi-name" className="input-field" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="upi-amt">Amount (INR, optional)</label><input id="upi-amt" type="number" min={0} className="input-field" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="upi-note">Note (optional)</label><input id="upi-note" className="input-field" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </aside>
    </div>
  );
}

// 3. Business Card Maker (front & back, vCard QR, PNG & print PDF)
export function BusinessCardWorkspace() {
  const [template, setTemplate] = useState('navy');
  const [info, setInfo] = useState({
    name: 'Asha Patel',
    role: 'Principal Designer',
    company: 'WESTMERE TOOLS',
    phone: '+91 98200 00000',
    email: 'asha@westmeretools.example',
    website: 'westmeretools.example',
  });
  const [qrUrl, setQrUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const themes = {
    navy: { bg: '#0B1F3A', text: '#F5F1E8', accent: '#C9A24B', backBg: '#F5F1E8', backText: '#0B1F3A' },
    cream: { bg: '#F5F1E8', text: '#0B1F3A', accent: '#C9A24B', backBg: '#0B1F3A', backText: '#F5F1E8' },
    white: { bg: '#FFFFFF', text: '#0B1F3A', accent: '#C9A24B', backBg: '#0B1F3A', backText: '#FFFFFF' },
  };
  const pal = themes[template] || themes.navy;

  useEffect(() => {
    const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${info.name}\nORG:${info.company}\nTITLE:${info.role}\nTEL:${info.phone}\nEMAIL:${info.email}\nURL:${info.website}\nEND:VCARD`;
    import('qrcode').then((QR) =>
      QR.toDataURL(vcard, { width: 220, margin: 1, color: { dark: '#0B1F3A', light: '#FFFFFF' } })
    ).then(setQrUrl);
  }, [info]);

  const drawCardCanvas = async (side) => {
    const c = document.createElement('canvas');
    c.width = 1050;
    c.height = 600;
    const ctx = c.getContext('2d');
    const isFront = side === 'front';
    ctx.fillStyle = isFront ? pal.bg : pal.backBg;
    ctx.fillRect(0, 0, 1050, 600);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, isFront ? 576 : 0, 1050, 24);

    if (isFront) {
      ctx.fillStyle = pal.accent;
      ctx.font = '700 28px Inter, sans-serif';
      ctx.fillText(info.company, 72, 110);
      ctx.fillStyle = pal.text;
      ctx.font = '800 58px Inter, sans-serif';
      ctx.fillText(info.name, 72, 260);
      ctx.font = '500 30px Inter, sans-serif';
      ctx.fillText(info.role, 72, 315);
      ctx.font = '400 24px Inter, sans-serif';
      ctx.fillText(`${info.phone}  ·  ${info.email}`, 72, 470);
      ctx.fillText(info.website, 72, 512);
    } else {
      ctx.fillStyle = pal.backText;
      ctx.font = '800 44px Inter, sans-serif';
      ctx.fillText(info.company, 72, 260);
      ctx.font = '400 24px Inter, sans-serif';
      ctx.fillText('Scan for contact card', 72, 310);
      if (qrUrl) {
        const img = new Image();
        await new Promise((res) => { img.onload = res; img.src = qrUrl; });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(720, 165, 250, 250);
        ctx.drawImage(img, 735, 180, 220, 220);
      }
    }
    return c;
  };

  const exportPng = async (side) => {
    const c = await drawCardCanvas(side);
    c.toBlob((blob) => blob && downloadBlob(blob, `business-card-${side}.png`), 'image/png');
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = await PDFDocument.create();
      for (const side of ['front', 'back']) {
        const c = await drawCardCanvas(side);
        const bytes = await (await fetch(c.toDataURL('image/png'))).arrayBuffer();
        const img = await pdf.embedPng(bytes);
        const page = pdf.addPage([252, 144]); // 3.5 x 2 in @ 72 pt
        page.drawImage(img, { x: 0, y: 0, width: 252, height: 144 });
      }
      downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'business-card-print.pdf');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Front &amp; Back Preview (3.5 × 2 in)</strong>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportPng('front')}><Download size={14} /> Front PNG</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportPng('back')}><Download size={14} /> Back PNG</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={exportPdf} disabled={busy}><Download size={14} /> {busy ? 'Exporting…' : 'Print PDF'}</button>
          </div>
        </div>
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          {/* Front */}
          <div style={{ width: '100%', maxWidth: 420, aspectRatio: '3.5/2', background: pal.bg, color: pal.text, borderRadius: 10, padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderBottom: `8px solid ${pal.accent}`, border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: pal.accent, letterSpacing: '0.06em' }}>{info.company}</div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{info.name}</div>
              <div style={{ fontSize: 13, opacity: 0.85 }}>{info.role}</div>
            </div>
            <div style={{ fontSize: 11.5, opacity: 0.9 }}>{info.phone} · {info.email}<br />{info.website}</div>
          </div>
          {/* Back */}
          <div style={{ width: '100%', maxWidth: 420, aspectRatio: '3.5/2', background: pal.backBg, color: pal.backText, borderRadius: 10, padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: `8px solid ${pal.accent}`, border: '1px solid var(--border)' }}>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{info.company}</div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>Scan for vCard</div>
            </div>
            {qrUrl && <img src={qrUrl} alt="vCard QR" style={{ width: 92, height: 92, background: '#FFF', padding: 4, borderRadius: 6 }} />}
          </div>
        </div>
      </div>

      <aside className="controls-panel">
        <div className="segmented">
          {[['navy', 'Navy'], ['cream', 'Cream'], ['white', 'White']].map(([id, label]) => (
            <button key={id} type="button" className={template === id ? 'active' : ''} onClick={() => setTemplate(id)}>{label}</button>
          ))}
        </div>
        {Object.entries({ name: 'Full name', role: 'Job title', company: 'Company', phone: 'Phone', email: 'Email', website: 'Website' }).map(([k, label]) => (
          <div key={k} className="control-group">
            <label className="control-label" htmlFor={`bc-${k}`}>{label}</label>
            <input id={`bc-${k}`} className="input-field" value={info[k]} onChange={(e) => setInfo((p) => ({ ...p, [k]: e.target.value }))} />
          </div>
        ))}
      </aside>
    </div>
  );
}

// 4. Barcode Generator (JsBarcode)
export function BarcodeWorkspace() {
  const [format, setFormat] = useState('EAN13');
  const [value, setValue] = useState('400638133393');
  const [error, setError] = useState('');
  const svgRef = useRef(null);
  const check = validateBarcode(format, value);

  useEffect(() => {
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError('');
    let active = true;
    import('jsbarcode').then((mod) => {
      if (!active || !svgRef.current) return;
      const JsBarcode = mod.default || mod;
      try {
        JsBarcode(svgRef.current, check.value, {
          format,
          lineColor: '#0B1F3A',
          background: '#FFFFFF',
          width: 2,
          height: 90,
          displayValue: true,
        });
      } catch (err) {
        setError(err?.message || 'Barcode could not be rendered.');
      }
    });
    return () => {
      active = false;
    };
  }, [format, value, check.ok, check.value]);

  const exportSvg = () => {
    if (!svgRef.current) return;
    const str = new XMLSerializer().serializeToString(svgRef.current);
    downloadBlob(new Blob([str], { type: 'image/svg+xml' }), `barcode-${format}.svg`);
  };

  const exportPng = () => {
    if (!svgRef.current) return;
    const str = new XMLSerializer().serializeToString(svgRef.current);
    const url = URL.createObjectURL(new Blob([str], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth * 2 || 600;
      c.height = img.naturalHeight * 2 || 240;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => b && downloadBlob(b, `barcode-${format}.png`), 'image/png');
    };
    img.src = url;
  };

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Barcode Preview</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={!check.ok} onClick={exportSvg}><Download size={14} /> SVG</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={!check.ok} onClick={exportPng}><Download size={14} /> PNG</button>
          </div>
        </div>
        <div className="stage-canvas-area checkerboard" style={{ flexDirection: 'column', gap: 10 }}>
          {error ? <div className="alert alert-danger">{error}</div> : <svg ref={svgRef} style={{ background: '#FFFFFF', padding: 12, borderRadius: 8 }} />}
          {check.ok && typeof check.checkDigit === 'number' && (
            <span className="badge badge-success">Check digit: {check.checkDigit} · Full: {check.value}</span>
          )}
        </div>
      </div>

      <aside className="controls-panel">
        <div className="control-group">
          <label className="control-label" htmlFor="bc-fmt">Format</label>
          <select id="bc-fmt" className="select-field" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="EAN13">EAN-13</option>
            <option value="CODE128">CODE128</option>
            <option value="UPC">UPC-A</option>
            <option value="CODE39">CODE39</option>
          </select>
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="bc-val">Value</label>
          <input id="bc-val" className="input-field" style={{ fontFamily: 'var(--font-mono)' }} value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
      </aside>
    </div>
  );
}

// 5. Expense Calculator
const EXP_KEY = 'westmere-expenses-v1';

export function ExpenseWorkspace() {
  const fileRef = useRef(null);
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(EXP_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [
      { id: '1', date: '2026-12-01', description: 'Cloud domain renewal', category: 'Software', amount: '1200' },
      { id: '2', date: '2026-12-05', description: 'Team lunch', category: 'Meals', amount: '2400' },
      { id: '3', date: '2026-12-10', description: 'Airport cab', category: 'Travel', amount: '850' },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(EXP_KEY, JSON.stringify(items));
    } catch {}
  }, [items]);

  const summary = summarizeExpenses(items);
  const maxAmt = summary.categories[0]?.amount || 1;

  const importCsv = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const Papa = (await import('papaparse')).default;
    const parsed = Papa.parse(await f.text(), { header: true, skipEmptyLines: true });
    const added = parsed.data
      .filter((r) => r.Amount || r.amount)
      .map((r, i) => ({
        id: String(Date.now() + i),
        date: r.Date || r.date || new Date().toISOString().slice(0, 10),
        description: r.Description || r.description || 'Imported item',
        category: r.Category || r.category || 'Other',
        amount: String(r.Amount || r.amount),
      }));
    if (added.length) setItems((p) => [...p, ...added]);
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>Total Expenses: {formatMoney(summary.total)} ({summary.count} items)</strong>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={importCsv} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Import CSV</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([summary.csv], { type: 'text/csv' }), 'expenses.csv')}><Download size={14} /> Export CSV</button>
            <button type="button" className="btn btn-accent btn-sm" onClick={() => setItems((p) => [...p, { id: String(Date.now()), date: new Date().toISOString().slice(0, 10), description: '', category: 'Other', amount: '0' }])}><Plus size={14} /> Add</button>
          </div>
        </div>
        {summary.categories.length > 0 && (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {summary.categories.map((cat) => (
              <div key={cat.category}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{cat.category}</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(cat.amount)} ({cat.percent}%)</span>
                </div>
                <div style={{ height: 10, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(cat.amount / maxAmt) * 100}%`, background: 'var(--primary)' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="stage-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((it) => (
          <div key={it.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
            <input type="date" className="input-field" style={{ flex: '1 1 135px' }} value={it.date} onChange={(e) => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, date: e.target.value } : x)))} />
            <input className="input-field" style={{ flex: '2 1 160px' }} placeholder="Description" value={it.description} onChange={(e) => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, description: e.target.value } : x)))} />
            <input className="input-field" style={{ flex: '1 1 120px' }} placeholder="Category" value={it.category} onChange={(e) => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, category: e.target.value } : x)))} />
            <input type="number" min={0} className="input-field" style={{ flex: '1 1 100px' }} value={it.amount} onChange={(e) => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, amount: e.target.value } : x)))} />
            <button type="button" className="icon-btn" style={{ width: 44, height: 44 }} onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))} aria-label="Delete expense"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
