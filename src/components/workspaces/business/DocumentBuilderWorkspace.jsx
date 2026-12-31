import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  Printer,
  Upload,
  FileJson,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  TAX_MODES,
  createDefaultDocument,
  calculateDocumentTotals,
  convertQuotationToInvoice,
  exportDocumentElementToPdf,
} from '../../../engines/business/documentEngine';
import { formatMoney } from '../../../engines/business/money';
import { downloadBlob } from '../../../utils/format';

const DRAFT_KEY = (docType) => `westmere-doc-draft-${docType}`;
const CLIENTS_KEY = 'westmere-doc-clients-v1';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function DocumentBuilderWorkspace({ tool }) {
  const docType = tool.docType || 'invoice';
  const navigate = useNavigate();
  const previewRef = useRef(null);
  const importRef = useRef(null);
  const logoRef = useRef(null);

  const [doc, setDoc] = useState(() => readStorage(DRAFT_KEY(docType), null) || createDefaultDocument(docType));
  const [savedClients, setSavedClients] = useState(() => readStorage(CLIENTS_KEY, []));
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY(docType), JSON.stringify(doc));
    } catch {}
  }, [doc, docType]);

  const totals = calculateDocumentTotals(doc);
  const moneyOpts = { currency: doc.currency, format: doc.numberFormat };
  const docTitle =
    docType === 'quotation' ? 'QUOTATION' : docType === 'purchase-order' ? 'PURCHASE ORDER' : 'TAX INVOICE';

  const updateField = (patch) => setDoc((p) => ({ ...p, ...patch }));
  const updateParty = (party, patch) => setDoc((p) => ({ ...p, [party]: { ...p[party], ...patch } }));
  const updateItem = (id, patch) =>
    setDoc((p) => ({
      ...p,
      items: p.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));

  const addItem = () => {
    setDoc((p) => ({
      ...p,
      items: [
        ...p.items,
        {
          id: String(Date.now() + Math.random()),
          name: '',
          hsn: '',
          qty: '1',
          rate: '0',
          discountPct: '0',
          taxRate: p.taxMode === 'uae_vat' ? '5' : p.taxMode === 'none' ? '0' : '18',
        },
      ],
    }));
  };

  const removeItem = (id) =>
    setDoc((p) => ({ ...p, items: p.items.filter((it) => it.id !== id) }));

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    setDoc((p) => {
      if (target < 0 || target >= p.items.length) return p;
      const copy = [...p.items];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...p, items: copy };
    });
  };

  const handleLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateField({ logoDataUrl: String(reader.result || '') });
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveClient = () => {
    if (!doc.client.name?.trim()) return;
    const next = [doc.client, ...savedClients.filter((c) => c.name !== doc.client.name)].slice(0, 20);
    setSavedClients(next);
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(next));
    } catch {}
    setNotice(`Saved client "${doc.client.name}" in browser storage.`);
  };

  const handleConvertToInvoice = () => {
    const inv = convertQuotationToInvoice(doc);
    try {
      localStorage.setItem(DRAFT_KEY('invoice'), JSON.stringify(inv));
    } catch {}
    navigate('/business-tools/invoice-generator');
  };

  const handleExportPdf = async () => {
    if (!previewRef.current) return;
    setExporting(true);
    setNotice('');
    try {
      const blob = await exportDocumentElementToPdf(previewRef.current, `${doc.docNumber || docType}.pdf`);
      downloadBlob(blob, `${doc.docNumber || docType}.pdf`);
      setNotice('PDF generated. For best Hindi/Urdu complex-script shaping, you can also use Print / Save as PDF.');
    } catch (err) {
      setNotice(`Direct PDF failed (${err.message}). Use Print / Save as PDF instead.`);
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = () => {
    downloadBlob(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }), `${doc.docNumber || docType}.json`);
  };

  const handleImportJson = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (parsed && Array.isArray(parsed.items)) {
        setDoc({ ...parsed, docType });
        setNotice('Draft imported.');
      } else {
        setNotice('Invalid draft JSON file.');
      }
    } catch {
      setNotice('Could not parse JSON draft file.');
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Action Toolbar */}
      <div className="stage-card no-print">
        <div className="stage-toolbar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleExportPdf} disabled={exporting}>
              <Download size={15} /> {exporting ? 'Generating PDF…' : 'Download PDF'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save as PDF
            </button>
            {docType === 'quotation' && (
              <button type="button" className="btn btn-accent btn-sm" onClick={handleConvertToInvoice}>
                Convert to Invoice <ArrowRight size={15} />
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportJson}>
              <FileJson size={14} /> Export JSON
            </button>
            <input ref={importRef} type="file" accept=".json,application/json" className="sr-only" onChange={handleImportJson} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => importRef.current?.click()}>
              <Upload size={14} /> Import JSON
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setDoc(createDefaultDocument(docType))}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>
        <div style={{ padding: '8px 16px', fontSize: 12.5, color: 'var(--text-muted)', borderTop: '1px solid var(--border)' }}>
          Drafts &amp; saved clients stay in browser storage (clearing browser data deletes them; use Export JSON to back up).
          {notice && <strong style={{ color: 'var(--text)', marginLeft: 8 }}>{notice}</strong>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, alignItems: 'start' }}>
        {/* Editor Column */}
        <div className="stage-card no-print" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="control-row-3">
            <div className="control-group">
              <label className="control-label" htmlFor="doc-num">Doc #</label>
              <input id="doc-num" className="input-field" value={doc.docNumber} onChange={(e) => updateField({ docNumber: e.target.value })} />
            </div>
            <div className="control-group">
              <label className="control-label" htmlFor="doc-issue">Issue Date</label>
              <input id="doc-issue" type="date" className="input-field" value={doc.issueDate} onChange={(e) => updateField({ issueDate: e.target.value })} />
            </div>
            <div className="control-group">
              <label className="control-label" htmlFor="doc-due">{docType === 'quotation' ? 'Valid Until' : 'Due Date'}</label>
              <input id="doc-due" type="date" className="input-field" value={doc.dueDate} onChange={(e) => updateField({ dueDate: e.target.value })} />
            </div>
          </div>

          <div className="control-row-3">
            <div className="control-group">
              <label className="control-label" htmlFor="doc-curr">Currency</label>
              <select
                id="doc-curr"
                className="select-field"
                value={doc.currency}
                onChange={(e) =>
                  updateField({
                    currency: e.target.value,
                    numberFormat: e.target.value === 'INR' ? 'indian' : 'international',
                  })
                }
              >
                <option value="INR">INR (₹)</option>
                <option value="AED">AED</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div className="control-group">
              <label className="control-label" htmlFor="doc-tax">Tax Mode</label>
              <select
                id="doc-tax"
                className="select-field"
                value={doc.taxMode}
                onChange={(e) => {
                  const m = e.target.value;
                  const defRate = m === 'uae_vat' ? '5' : m === 'none' ? '0' : '18';
                  setDoc((p) => ({
                    ...p,
                    taxMode: m,
                    items: p.items.map((it) => ({ ...it, taxRate: defRate })),
                  }));
                }}
              >
                {TAX_MODES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="control-group">
              <label className="control-label" htmlFor="doc-fmt">Number Format</label>
              <select id="doc-fmt" className="select-field" value={doc.numberFormat} onChange={(e) => updateField({ numberFormat: e.target.value })}>
                <option value="indian">Indian (1,00,000)</option>
                <option value="international">Intl (100,000)</option>
              </select>
            </div>
          </div>

          {/* Business Details */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>From (Your Business)</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                <input ref={logoRef} type="file" accept="image/*" className="sr-only" onChange={handleLogo} />
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => logoRef.current?.click()}>
                  {doc.logoDataUrl ? 'Change Logo' : 'Upload Logo'}
                </button>
                {doc.logoDataUrl && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateField({ logoDataUrl: '' })}>Remove</button>
                )}
              </div>
            </div>
            <input className="input-field" placeholder="Business name" value={doc.business.name} onChange={(e) => updateParty('business', { name: e.target.value })} />
            <input className="input-field" placeholder="Address" value={doc.business.address} onChange={(e) => updateParty('business', { address: e.target.value })} />
            <div className="control-row-2">
              <input className="input-field" placeholder="GSTIN / TRN / Tax ID" value={doc.business.taxId} onChange={(e) => updateParty('business', { taxId: e.target.value })} />
              <input className="input-field" placeholder="Email / Phone" value={doc.business.email} onChange={(e) => updateParty('business', { email: e.target.value })} />
            </div>
          </div>

          {/* Client Details */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <strong style={{ fontSize: 13 }}>{docType === 'purchase-order' ? 'Vendor / Supplier' : 'Bill To (Client)'}</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                {savedClients.length > 0 && (
                  <select
                    className="select-field"
                    style={{ width: 140, minHeight: 34 }}
                    defaultValue=""
                    onChange={(e) => {
                      const picked = savedClients.find((c) => c.name === e.target.value);
                      if (picked) updateField({ client: { ...picked } });
                    }}
                  >
                    <option value="">Load saved…</option>
                    {savedClients.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                )}
                <button type="button" className="btn btn-secondary btn-sm" onClick={saveClient}>Save client</button>
              </div>
            </div>
            <input className="input-field" placeholder="Client / Vendor name" value={doc.client.name} onChange={(e) => updateParty('client', { name: e.target.value })} />
            <input className="input-field" placeholder="Address" value={doc.client.address} onChange={(e) => updateParty('client', { address: e.target.value })} />
            <div className="control-row-2">
              <input className="input-field" placeholder="GSTIN / TRN / Tax ID" value={doc.client.taxId} onChange={(e) => updateParty('client', { taxId: e.target.value })} />
              <input className="input-field" placeholder="Email" value={doc.client.email} onChange={(e) => updateParty('client', { email: e.target.value })} />
            </div>
          </div>

          {/* Line Items */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>Line Items ({doc.items.length})</strong>
              <button type="button" className="btn btn-primary btn-sm" onClick={addItem}>
                <Plus size={14} /> Add item
              </button>
            </div>
            {doc.items.map((item, idx) => (
              <div key={item.id} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input-field" style={{ flex: 1 }} placeholder="Item description" value={item.name} onChange={(e) => updateItem(item.id, { name: e.target.value })} />
                  <input className="input-field" style={{ width: 92 }} placeholder="HSN/SAC" value={item.hsn} onChange={(e) => updateItem(item.id, { hsn: e.target.value })} />
                  <button type="button" className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => moveItem(idx, -1)} disabled={idx === 0} aria-label="Move up"><ArrowUp size={14} /></button>
                  <button type="button" className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => moveItem(idx, 1)} disabled={idx === doc.items.length - 1} aria-label="Move down"><ArrowDown size={14} /></button>
                  <button type="button" className="icon-btn" style={{ width: 38, height: 38 }} onClick={() => removeItem(item.id)} aria-label="Remove item"><Trash2 size={14} /></button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  <input className="input-field" type="number" min={0} placeholder="Qty" value={item.qty} onChange={(e) => updateItem(item.id, { qty: e.target.value })} title="Quantity" />
                  <input className="input-field" type="number" min={0} placeholder="Rate" value={item.rate} onChange={(e) => updateItem(item.id, { rate: e.target.value })} title="Rate" />
                  <input className="input-field" type="number" min={0} max={100} placeholder="Disc %" value={item.discountPct} onChange={(e) => updateItem(item.id, { discountPct: e.target.value })} title="Discount %" />
                  <input className="input-field" type="number" min={0} max={100} placeholder="Tax %" value={item.taxRate} onChange={(e) => updateItem(item.id, { taxRate: e.target.value })} title="Tax %" />
                </div>
              </div>
            ))}
          </div>

          <div className="control-row-2">
            <div className="control-group">
              <label className="control-label" htmlFor="doc-ship">Shipping</label>
              <input id="doc-ship" type="number" min={0} className="input-field" value={doc.shipping} onChange={(e) => updateField({ shipping: e.target.value })} />
            </div>
            <label className="checkbox-row" style={{ alignSelf: 'end' }}>
              <input type="checkbox" checked={Boolean(doc.applyRoundOff)} onChange={(e) => updateField({ applyRoundOff: e.target.checked })} />
              <span>Round off grand total</span>
            </label>
          </div>

          <textarea className="textarea-field" placeholder="Bank / UPI details" value={doc.bankDetails} onChange={(e) => updateField({ bankDetails: e.target.value })} style={{ minHeight: 56 }} />
          <textarea className="textarea-field" placeholder="Notes" value={doc.notes} onChange={(e) => updateField({ notes: e.target.value })} style={{ minHeight: 52 }} />
          <textarea className="textarea-field" placeholder="Terms & conditions" value={doc.terms} onChange={(e) => updateField({ terms: e.target.value })} style={{ minHeight: 52 }} />
        </div>

        {/* Live A4 Preview Sheet */}
        <div
          ref={previewRef}
          className="print-only-sheet"
          style={{
            background: '#FFFFFF',
            color: '#111827',
            border: '1px solid var(--border-strong)',
            borderRadius: 10,
            padding: 28,
            fontSize: 12.5,
            lineHeight: 1.45,
          }}
        >
          <div data-pdf-header style={{ paddingBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, borderBottom: '3px solid #0B1F3A', paddingBottom: 14, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {doc.logoDataUrl && (
                  <img src={doc.logoDataUrl} alt="Business logo" style={{ maxHeight: 48, maxWidth: 110, objectFit: 'contain' }} />
                )}
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#0B1F3A' }}>{doc.business.name || 'Your Business'}</div>
                  <div style={{ fontSize: 11.5, color: '#4B5563', whiteSpace: 'pre-line' }} dir="auto">{doc.business.address}</div>
                  {doc.business.taxId && <div style={{ fontSize: 11, color: '#374151' }}>Tax ID: {doc.business.taxId}</div>}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '0.04em', color: '#0B1F3A' }}>{docTitle}</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#854D0E', fontWeight: 700 }}>{doc.docNumber}</div>
                <div style={{ fontSize: 11, color: '#4B5563' }}>Issued: {doc.issueDate}</div>
                <div style={{ fontSize: 11, color: '#4B5563' }}>{docType === 'quotation' ? 'Valid Until' : 'Due'}: {doc.dueDate}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6B7280', fontWeight: 700, marginBottom: 4 }}>
                  {docType === 'purchase-order' ? 'Vendor' : 'Bill To'}
                </div>
                <div style={{ fontWeight: 700, color: '#111827' }} dir="auto">{doc.client.name || 'Client Name'}</div>
                <div style={{ fontSize: 11.5, color: '#4B5563', whiteSpace: 'pre-line' }} dir="auto">{doc.client.address}</div>
                {doc.client.taxId && <div style={{ fontSize: 11, color: '#374151' }}>Tax ID: {doc.client.taxId}</div>}
                {doc.client.email && <div style={{ fontSize: 11, color: '#374151' }}>{doc.client.email}</div>}
              </div>
              <div style={{ textAlign: 'right', alignSelf: 'end' }}>
                <span style={{ display: 'inline-block', padding: '4px 10px', background: '#F5F1E8', border: '1px solid #C9A24B', borderRadius: 4, fontSize: 11, fontWeight: 700, color: '#0B1F3A' }}>
                  {TAX_MODES.find((m) => m.id === doc.taxMode)?.label}
                </span>
              </div>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
            <thead data-pdf-thead>
              <tr style={{ background: '#0B1F3A', color: '#FFFFFF', textAlign: 'left' }}>
                <th style={{ padding: '7px 6px' }}>#</th>
                <th style={{ padding: '7px 6px' }}>Item / Description</th>
                <th style={{ padding: '7px 6px' }}>HSN</th>
                <th style={{ padding: '7px 6px', textAlign: 'right' }}>Qty</th>
                <th style={{ padding: '7px 6px', textAlign: 'right' }}>Rate</th>
                <th style={{ padding: '7px 6px', textAlign: 'right' }}>Disc</th>
                <th style={{ padding: '7px 6px', textAlign: 'right' }}>Tax</th>
                <th style={{ padding: '7px 6px', textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {totals.lines.map((line, idx) => (
                <tr key={line.id} data-pdf-row style={{ borderBottom: '1px solid #E5E7EB' }}>
                  <td style={{ padding: '7px 6px' }}>{idx + 1}</td>
                  <td style={{ padding: '7px 6px', fontWeight: 600 }} dir="auto">{line.name || '—'}</td>
                  <td style={{ padding: '7px 6px', fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>{line.hsn}</td>
                  <td style={{ padding: '7px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{line.qty}</td>
                  <td style={{ padding: '7px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{formatMoney(line.rate, moneyOpts)}</td>
                  <td style={{ padding: '7px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{line.discountPct}%</td>
                  <td style={{ padding: '7px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{line.taxRateNum}%</td>
                  <td style={{ padding: '7px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{formatMoney(line.lineTotal, moneyOpts)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div data-pdf-footer style={{ paddingTop: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 16 }}>
              <div style={{ fontSize: 11, color: '#374151', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#6B7280', fontWeight: 700 }}>Amount in Words</div>
                  <div style={{ fontWeight: 600, color: '#0B1F3A' }}>{totals.inWords}</div>
                </div>
                {doc.bankDetails && (
                  <div>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#6B7280', fontWeight: 700 }}>Bank / UPI</div>
                    <div style={{ whiteSpace: 'pre-line' }}>{doc.bankDetails}</div>
                  </div>
                )}
                {doc.notes && (
                  <div>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#6B7280', fontWeight: 700 }}>Notes</div>
                    <div dir="auto">{doc.notes}</div>
                  </div>
                )}
                {doc.terms && (
                  <div>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#6B7280', fontWeight: 700 }}>Terms</div>
                    <div dir="auto">{doc.terms}</div>
                  </div>
                )}
              </div>

              <div style={{ fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.subtotal, moneyOpts)}</span></div>
                {totals.totalDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#166534' }}><span>Discount</span><span style={{ fontFamily: 'var(--font-mono)' }}>−{formatMoney(totals.totalDiscount, moneyOpts)}</span></div>
                )}
                {doc.taxMode === 'cgst_sgst' && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>CGST</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.cgst, moneyOpts)}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>SGST</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.sgst, moneyOpts)}</span></div>
                  </>
                )}
                {doc.taxMode === 'igst' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>IGST</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.igst, moneyOpts)}</span></div>
                )}
                {doc.taxMode === 'uae_vat' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>UAE VAT</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.vat, moneyOpts)}</span></div>
                )}
                {totals.shipping > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Shipping</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.shipping, moneyOpts)}</span></div>
                )}
                {totals.roundOff !== 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Round Off</span><span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.roundOff, moneyOpts)}</span></div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #0B1F3A', paddingTop: 6, marginTop: 4, fontSize: 14, fontWeight: 800, color: '#0B1F3A' }}>
                  <span>Grand Total</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{formatMoney(totals.grandTotal, moneyOpts)}</span>
                </div>

                <div style={{ marginTop: 22, paddingTop: 26, borderTop: '1px dashed #9CA3AF', textAlign: 'center', fontSize: 10.5, color: '#4B5563' }}>
                  Signature / Stamp — {doc.signatoryName || 'Authorized Signatory'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
