import { useState } from 'react';
import { Download, Plus, Trash2, Copy, Check } from 'lucide-react';
import {
  calculateGst,
  calculateProfitMargin,
  calculateDiscount,
  calculatePercentage,
  calculateLoanEmi,
  calculateSalary,
  calculateAge,
  calculateDateDifference,
  convertTimeZone,
  COMMON_TIMEZONES,
} from '../../../engines/business/calculators';
import { formatMoney, formatNumber } from '../../../engines/business/money';
import { downloadBlob } from '../../../utils/format';

function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(String(text)).catch(() => {});
        setOk(true);
        setTimeout(() => setOk(false), 1200);
      }}
    >
      {ok ? <Check size={14} /> : <Copy size={14} />}
      {ok ? 'Copied' : 'Copy'}
    </button>
  );
}

// 1. GST Calculator
export function GstWorkspace() {
  const [amount, setAmount] = useState('1000');
  const [rate, setRate] = useState('18');
  const [mode, setMode] = useState('add');
  const [split, setSplit] = useState('cgst_sgst');
  const res = calculateGst({ amount, rate, mode, split });

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar">
          <strong style={{ fontSize: 13 }}>GST Breakdown</strong>
          {res.ok && <CopyBtn text={`Base: ${res.base}, GST (${res.rate}%): ${res.tax}, Total: ${res.total}`} />}
        </div>
        {!res.ok ? (
          <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <div className="stats-strip" style={{ borderTop: 0 }}>
            <div className="stat-item"><span className="stat-label">Base Amount</span><span className="stat-val">{formatMoney(res.base)}</span></div>
            <div className="stat-item"><span className="stat-label">Total GST ({res.rate}%)</span><span className="stat-val">{formatMoney(res.tax)}</span></div>
            {split === 'cgst_sgst' ? (
              <>
                <div className="stat-item"><span className="stat-label">CGST ({res.rate / 2}%)</span><span className="stat-val">{formatMoney(res.cgst)}</span></div>
                <div className="stat-item"><span className="stat-label">SGST ({res.rate / 2}%)</span><span className="stat-val">{formatMoney(res.sgst)}</span></div>
              </>
            ) : (
              <div className="stat-item"><span className="stat-label">IGST ({res.rate}%)</span><span className="stat-val">{formatMoney(res.igst)}</span></div>
            )}
            <div className="stat-item"><span className="stat-label">Final Total</span><span className="stat-val good">{formatMoney(res.total)}</span></div>
          </div>
        )}
      </div>

      <aside className="controls-panel">
        <div className="segmented">
          <button type="button" className={mode === 'add' ? 'active' : ''} onClick={() => setMode('add')}>Add GST</button>
          <button type="button" className={mode === 'remove' ? 'active' : ''} onClick={() => setMode('remove')}>Remove GST</button>
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="gst-amt">{mode === 'add' ? 'Base amount' : 'Tax-inclusive total'}</label>
          <input id="gst-amt" type="number" min={0} className="input-field" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="control-group">
          <label className="control-label" htmlFor="gst-rate">GST rate (%)</label>
          <input id="gst-rate" type="number" min={0} max={100} className="input-field" value={rate} onChange={(e) => setRate(e.target.value)} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['5', '12', '18', '28'].map((r) => (
              <button key={r} type="button" className={`btn btn-sm ${rate === r ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setRate(r)}>{r}%</button>
            ))}
          </div>
        </div>
        <div className="segmented">
          <button type="button" className={split === 'cgst_sgst' ? 'active' : ''} onClick={() => setSplit('cgst_sgst')}>CGST + SGST</button>
          <button type="button" className={split === 'igst' ? 'active' : ''} onClick={() => setSplit('igst')}>IGST</button>
        </div>
      </aside>
    </div>
  );
}

// 2. Profit Margin Calculator
export function MarginWorkspace() {
  const [cost, setCost] = useState('80');
  const [price, setPrice] = useState('100');
  const [targetMargin, setTargetMargin] = useState('');
  const res = calculateProfitMargin({ cost, price, targetMargin });

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Margin &amp; Markup</strong></div>
        {!res.ok ? (
          <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <div className="stats-strip" style={{ borderTop: 0 }}>
            <div className="stat-item"><span className="stat-label">Cost</span><span className="stat-val">{formatMoney(res.cost)}</span></div>
            <div className="stat-item"><span className="stat-label">Selling Price</span><span className="stat-val">{formatMoney(res.price)}</span></div>
            <div className="stat-item"><span className="stat-label">Profit</span><span className="stat-val good">{formatMoney(res.profit)}</span></div>
            <div className="stat-item"><span className="stat-label">Margin</span><span className="stat-val">{res.margin}%</span></div>
            <div className="stat-item"><span className="stat-label">Markup</span><span className="stat-val">{res.markup}%</span></div>
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="pm-cost">Cost price</label><input id="pm-cost" type="number" min={0} className="input-field" value={cost} onChange={(e) => setCost(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="pm-price">Selling price</label><input id="pm-price" type="number" min={0} className="input-field" value={price} onChange={(e) => { setTargetMargin(''); setPrice(e.target.value); }} /></div>
        <div className="control-group"><label className="control-label" htmlFor="pm-tm">OR solve from target margin (%)</label><input id="pm-tm" type="number" min={0} max={99.9} placeholder="e.g. 30" className="input-field" value={targetMargin} onChange={(e) => setTargetMargin(e.target.value)} /></div>
      </aside>
    </div>
  );
}

// 3. Discount Calculator
export function DiscountWorkspace() {
  const [price, setPrice] = useState('2000');
  const [discounts, setDiscounts] = useState(['10', '5']);
  const res = calculateDiscount({ price, discounts });

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Discount Breakdown</strong></div>
        {!res.ok ? (
          <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <>
            <div className="stats-strip" style={{ borderTop: 0 }}>
              <div className="stat-item"><span className="stat-label">Original</span><span className="stat-val">{formatMoney(res.originalPrice)}</span></div>
              <div className="stat-item"><span className="stat-label">Total Savings</span><span className="stat-val good">{formatMoney(res.totalSavings)}</span></div>
              <div className="stat-item"><span className="stat-label">Effective %</span><span className="stat-val">{res.effectivePercent}%</span></div>
              <div className="stat-item"><span className="stat-label">Final Price</span><span className="stat-val">{formatMoney(res.finalPrice)}</span></div>
            </div>
            {res.steps.length > 0 && (
              <div style={{ padding: 16 }}>
                {res.steps.map((s) => (
                  <div key={s.step} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13.5 }}>
                    <span>Step {s.step}: −{s.percent}%</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>Saved {formatMoney(s.saved)} → {formatMoney(s.after)}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="dc-price">Original price</label><input id="dc-price" type="number" min={0} className="input-field" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
        {discounts.map((d, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="number" min={0} max={100} className="input-field" value={d} onChange={(e) => setDiscounts((p) => p.map((x, idx) => (idx === i ? e.target.value : x)))} placeholder={`Discount ${i + 1} %`} />
            {discounts.length > 1 && <button type="button" className="icon-btn" onClick={() => setDiscounts((p) => p.filter((_, idx) => idx !== i))}><Trash2 size={15} /></button>}
          </div>
        ))}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDiscounts((p) => [...p, ''])}><Plus size={14} /> Add stacked discount</button>
      </aside>
    </div>
  );
}

// 4. Percentage Calculator
export function PercentageWorkspace() {
  const [mode, setMode] = useState('of');
  const [a, setA] = useState('18');
  const [b, setB] = useState('1000');
  const res = calculatePercentage(mode, a, b);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Result</strong></div>
        <div style={{ padding: 24 }}>
          {!res.ok ? (
            <div className="alert alert-danger">{res.error}</div>
          ) : (
            <>
              <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--primary)' }}>
                {formatNumber(res.result)}{res.suffix || ''}
              </div>
              <p style={{ marginTop: 8, fontFamily: 'var(--font-mono)', fontSize: 13 }}>{res.formula}</p>
            </>
          )}
        </div>
      </div>
      <aside className="controls-panel">
        <select className="select-field" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="of">What is A% of B?</option>
          <option value="whatPercent">A is what % of B?</option>
          <option value="increase">Increase A by B%</option>
          <option value="decrease">Decrease A by B%</option>
        </select>
        <input type="number" className="input-field" value={a} onChange={(e) => setA(e.target.value)} placeholder="Value A" />
        <input type="number" className="input-field" value={b} onChange={(e) => setB(e.target.value)} placeholder="Value B" />
      </aside>
    </div>
  );
}

// 5. Loan EMI Calculator
export function EmiWorkspace() {
  const [principal, setPrincipal] = useState('100000');
  const [annualRate, setAnnualRate] = useState('12');
  const [months, setMonths] = useState('12');
  const res = calculateLoanEmi({ principal, annualRate, months });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="workspace-grid">
        <div className="stage-card">
          <div className="stage-toolbar">
            <strong style={{ fontSize: 13 }}>Loan Summary</strong>
            {res.ok && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadBlob(new Blob([res.csv], { type: 'text/csv' }), 'emi-schedule.csv')}>
                <Download size={14} /> Export CSV
              </button>
            )}
          </div>
          {!res.ok ? (
            <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
          ) : (
            <div className="stats-strip" style={{ borderTop: 0 }}>
              <div className="stat-item"><span className="stat-label">Monthly EMI</span><span className="stat-val good">{formatMoney(res.emi)}</span></div>
              <div className="stat-item"><span className="stat-label">Total Interest</span><span className="stat-val">{formatMoney(res.totalInterest)}</span></div>
              <div className="stat-item"><span className="stat-label">Total Payment</span><span className="stat-val">{formatMoney(res.totalPayment)}</span></div>
            </div>
          )}
        </div>
        <aside className="controls-panel">
          <div className="control-group"><label className="control-label" htmlFor="emi-p">Principal</label><input id="emi-p" type="number" min={1} className="input-field" value={principal} onChange={(e) => setPrincipal(e.target.value)} /></div>
          <div className="control-group"><label className="control-label" htmlFor="emi-r">Annual Interest Rate (%)</label><input id="emi-r" type="number" min={0} max={100} step="0.1" className="input-field" value={annualRate} onChange={(e) => setAnnualRate(e.target.value)} /></div>
          <div className="control-group"><label className="control-label" htmlFor="emi-n">Tenure (months)</label><input id="emi-n" type="number" min={1} max={600} className="input-field" value={months} onChange={(e) => setMonths(e.target.value)} /></div>
        </aside>
      </div>

      {res.ok && (
        <div className="stage-card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '10px 14px' }}>Month</th>
                <th style={{ padding: '10px 14px' }}>EMI</th>
                <th style={{ padding: '10px 14px' }}>Principal</th>
                <th style={{ padding: '10px 14px' }}>Interest</th>
                <th style={{ padding: '10px 14px' }}>Balance</th>
              </tr>
            </thead>
            <tbody>
              {res.schedule.slice(0, 60).map((row) => (
                <tr key={row.month} style={{ borderBottom: '1px solid var(--border)', fontFamily: 'var(--font-mono)' }}>
                  <td style={{ padding: '7px 14px' }}>{row.month}</td>
                  <td style={{ padding: '7px 14px' }}>{formatMoney(row.payment)}</td>
                  <td style={{ padding: '7px 14px' }}>{formatMoney(row.principal)}</td>
                  <td style={{ padding: '7px 14px' }}>{formatMoney(row.interest)}</td>
                  <td style={{ padding: '7px 14px' }}>{formatMoney(row.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 6. Salary Calculator
export function SalaryWorkspace() {
  const [earnings, setEarnings] = useState([
    { id: 'e1', name: 'Basic Pay', amount: '50000' },
    { id: 'e2', name: 'HRA', amount: '20000' },
    { id: 'e3', name: 'Special Allowance', amount: '10000' },
  ]);
  const [deductions, setDeductions] = useState([
    { id: 'd1', name: 'PF / Retirement', amount: '3600' },
    { id: 'd2', name: 'Income Tax (editable)', amount: '5000' },
  ]);
  const res = calculateSalary({ earnings, deductions });

  const renderList = (title, list, setList) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 13 }}>{title}</strong>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setList((p) => [...p, { id: String(Date.now()), name: '', amount: '0' }])}><Plus size={14} /> Add</button>
      </div>
      {list.map((it) => (
        <div key={it.id} style={{ display: 'flex', gap: 6 }}>
          <input className="input-field" placeholder="Component" value={it.name} onChange={(e) => setList((p) => p.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x)))} />
          <input type="number" min={0} className="input-field" style={{ width: 130 }} value={it.amount} onChange={(e) => setList((p) => p.map((x) => (x.id === it.id ? { ...x, amount: e.target.value } : x)))} />
          <button type="button" className="icon-btn" onClick={() => setList((p) => p.filter((x) => x.id !== it.id))}><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {res.ok && (
        <div className="stage-card">
          <div className="stats-strip" style={{ borderTop: 0 }}>
            <div className="stat-item"><span className="stat-label">Gross Monthly</span><span className="stat-val">{formatMoney(res.grossMonthly)}</span></div>
            <div className="stat-item"><span className="stat-label">Deductions Monthly</span><span className="stat-val">{formatMoney(res.deductionsMonthly)}</span></div>
            <div className="stat-item"><span className="stat-label">Net Monthly</span><span className="stat-val good">{formatMoney(res.netMonthly)}</span></div>
            <div className="stat-item"><span className="stat-label">Net Annual</span><span className="stat-val good">{formatMoney(res.netAnnual)}</span></div>
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        <div className="stage-card" style={{ padding: 18 }}>{renderList('Monthly Earnings', earnings, setEarnings)}</div>
        <div className="stage-card" style={{ padding: 18 }}>{renderList('Monthly Deductions (no hardcoded tax slabs)', deductions, setDeductions)}</div>
      </div>
    </div>
  );
}

// 7. Age Calculator
export function AgeWorkspace() {
  const [dob, setDob] = useState('2000-01-01');
  const [asOf, setAsOf] = useState('2026-12-31');
  const res = calculateAge(dob, asOf);

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Exact Age</strong></div>
        {!res.ok ? (
          <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <div className="stats-strip" style={{ borderTop: 0 }}>
            <div className="stat-item"><span className="stat-label">Age</span><span className="stat-val good">{res.years} years, {res.months} months, {res.days} days</span></div>
            <div className="stat-item"><span className="stat-label">Total Days</span><span className="stat-val">{formatNumber(res.totalDays, { decimals: 0 })}</span></div>
            <div className="stat-item"><span className="stat-label">Next Birthday</span><span className="stat-val">{res.nextBirthday} ({res.daysToNextBirthday}d)</span></div>
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="age-dob">Date of Birth</label><input id="age-dob" type="date" className="input-field" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="age-asof">As of Date</label><input id="age-asof" type="date" className="input-field" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></div>
      </aside>
    </div>
  );
}

// 8. Date Difference Calculator
export function DateDiffWorkspace() {
  const [start, setStart] = useState('2026-01-01');
  const [end, setEnd] = useState('2026-12-31');
  const [includeEnd, setIncludeEnd] = useState(false);
  const [weekendDays, setWeekendDays] = useState([0, 6]);
  const res = calculateDateDifference(start, end, { includeEnd, weekendDays });

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const toggleDay = (d) => setWeekendDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Date Difference</strong></div>
        {!res.ok ? (
          <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <div className="stats-strip" style={{ borderTop: 0 }}>
            <div className="stat-item"><span className="stat-label">Total Days</span><span className="stat-val good">{res.totalDays}</span></div>
            <div className="stat-item"><span className="stat-label">Weeks</span><span className="stat-val">{res.weeks}</span></div>
            <div className="stat-item"><span className="stat-label">Approx. Months</span><span className="stat-val">{res.monthsApprox}</span></div>
            <div className="stat-item"><span className="stat-label">Business Days</span><span className="stat-val">{res.businessDays ?? 'Range >100y'}</span></div>
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="dd-s">Start date</label><input id="dd-s" type="date" className="input-field" value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div className="control-group"><label className="control-label" htmlFor="dd-e">End date</label><input id="dd-e" type="date" className="input-field" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        <label className="checkbox-row"><input type="checkbox" checked={includeEnd} onChange={(e) => setIncludeEnd(e.target.checked)} /><span>Include end date (+1 day)</span></label>
        <div className="control-group">
          <span className="control-label">Weekend days</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {dayNames.map((n, idx) => (
              <button key={n} type="button" className={`btn btn-sm ${weekendDays.includes(idx) ? 'btn-primary' : 'btn-secondary'}`} onClick={() => toggleDay(idx)}>{n}</button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

// 9. Time Zone Converter
export function TimeZoneWorkspace() {
  const [dateTime, setDateTime] = useState('2026-01-15T12:00');
  const [sourceZone, setSourceZone] = useState('Asia/Kolkata');
  const [targets, setTargets] = useState(['Asia/Dubai', 'UTC', 'Europe/London', 'America/New_York']);
  const res = convertTimeZone(dateTime, sourceZone, targets);

  const toggleTarget = (z) => setTargets((p) => (p.includes(z) ? p.filter((x) => x !== z) : [...p, z]));

  return (
    <div className="workspace-grid">
      <div className="stage-card">
        <div className="stage-toolbar"><strong style={{ fontSize: 13 }}>Converted Times (DST-safe IANA)</strong></div>
        {!res.ok ? (
          <div style={{ padding: 20 }}><div className="alert alert-danger">{res.error}</div></div>
        ) : (
          <div style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
            {res.targets.map((t) => {
              const meta = COMMON_TIMEZONES.find((c) => c.id === t.zone);
              return (
                <div key={t.zone} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{meta?.label || t.zone}</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{t.time}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{t.date} · {t.tzName}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <aside className="controls-panel">
        <div className="control-group"><label className="control-label" htmlFor="tz-dt">Date &amp; Time</label><input id="tz-dt" type="datetime-local" className="input-field" value={dateTime} onChange={(e) => setDateTime(e.target.value)} /></div>
        <div className="control-group">
          <label className="control-label" htmlFor="tz-src">Source Zone</label>
          <select id="tz-src" className="select-field" value={sourceZone} onChange={(e) => setSourceZone(e.target.value)}>
            {COMMON_TIMEZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
          </select>
        </div>
        <div className="control-group">
          <span className="control-label">Target Cities</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {COMMON_TIMEZONES.map((z) => (
              <button key={z.id} type="button" className={`btn btn-sm ${targets.includes(z.id) ? 'btn-primary' : 'btn-secondary'}`} onClick={() => toggleTarget(z.id)}>{z.label.split(' ')[0]}</button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
