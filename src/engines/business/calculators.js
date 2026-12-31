import Decimal from 'decimal.js';
import { toDecimal, round2 } from './money';

// 1. GST Calculator
export function calculateGst({ amount, rate = 18, mode = 'add', split = 'cgst_sgst' }) {
  const amt = toDecimal(amount);
  const rt = toDecimal(rate);
  if (!amt || amt.isNegative()) return { ok: false, error: 'Enter a valid non-negative amount.' };
  if (!rt || rt.isNegative() || rt.gt(100)) return { ok: false, error: 'GST rate must be between 0% and 100%.' };

  const factor = rt.div(100);
  let base;
  let total;
  let tax;

  if (mode === 'remove') {
    total = round2(amt);
    base = round2(amt.div(factor.plus(1)));
    tax = round2(total.minus(base));
  } else {
    base = round2(amt);
    tax = round2(amt.times(factor));
    total = round2(base.plus(tax));
  }

  const halfTax = round2(tax.div(2));
  const otherHalf = round2(tax.minus(halfTax));

  return {
    ok: true,
    mode,
    rate: Number(rt),
    base: base.toNumber(),
    tax: tax.toNumber(),
    total: total.toNumber(),
    cgst: split === 'cgst_sgst' ? halfTax.toNumber() : 0,
    sgst: split === 'cgst_sgst' ? otherHalf.toNumber() : 0,
    igst: split === 'igst' ? tax.toNumber() : 0,
  };
}

// 2. Profit Margin Calculator
export function calculateProfitMargin({ cost, price, targetMargin }) {
  const c = toDecimal(cost);
  if (!c || c.isNegative()) return { ok: false, error: 'Enter a valid non-negative cost.' };

  let p = toDecimal(price);
  if (targetMargin !== undefined && targetMargin !== '' && targetMargin !== null) {
    const m = toDecimal(targetMargin);
    if (!m || m.lt(0) || m.gte(100)) {
      return { ok: false, error: 'Target margin must be between 0% and 99.99%.' };
    }
    p = c.div(new Decimal(1).minus(m.div(100)));
  }

  if (!p || p.lte(0)) return { ok: false, error: 'Enter a valid selling price greater than zero.' };

  const profit = round2(p.minus(c));
  const margin = round2(profit.div(p).times(100));
  const markup = c.isZero() ? new Decimal(0) : round2(profit.div(c).times(100));

  return {
    ok: true,
    cost: round2(c).toNumber(),
    price: round2(p).toNumber(),
    profit: profit.toNumber(),
    margin: margin.toNumber(),
    markup: markup.toNumber(),
  };
}

// 3. Discount Calculator (single & stacked)
export function calculateDiscount({ price, discounts = [] }) {
  const start = toDecimal(price);
  if (!start || start.isNegative()) return { ok: false, error: 'Enter a valid non-negative price.' };

  let current = start;
  const steps = [];
  for (let i = 0; i < discounts.length; i++) {
    const dVal = discounts[i];
    if (dVal === '' || dVal === null || dVal === undefined) continue;
    const pct = toDecimal(dVal);
    if (!pct || pct.isNegative() || pct.gt(100)) {
      return { ok: false, error: `Discount #${i + 1} must be between 0% and 100%.` };
    }
    const saved = round2(current.times(pct).div(100));
    const after = round2(current.minus(saved));
    steps.push({ step: i + 1, percent: Number(pct), saved: saved.toNumber(), after: after.toNumber() });
    current = after;
  }

  const finalPrice = round2(current);
  const totalSavings = round2(start.minus(finalPrice));
  const effectivePercent = start.isZero() ? new Decimal(0) : round2(totalSavings.div(start).times(100));

  return {
    ok: true,
    originalPrice: round2(start).toNumber(),
    finalPrice: finalPrice.toNumber(),
    totalSavings: totalSavings.toNumber(),
    effectivePercent: effectivePercent.toNumber(),
    steps,
  };
}

// 4. Percentage Calculator
export function calculatePercentage(mode, aVal, bVal) {
  const a = toDecimal(aVal);
  const b = toDecimal(bVal);
  if (!a || !b) return { ok: false, error: 'Enter valid numeric values.' };

  if (mode === 'of') {
    const res = round2(a.div(100).times(b));
    return { ok: true, result: res.toNumber(), formula: `(${a} ÷ 100) × ${b} = ${res}` };
  }
  if (mode === 'whatPercent') {
    if (b.isZero()) return { ok: false, error: 'Denominator cannot be zero.' };
    const res = round2(a.div(b).times(100));
    return { ok: true, result: res.toNumber(), suffix: '%', formula: `(${a} ÷ ${b}) × 100 = ${res}%` };
  }
  if (mode === 'increase') {
    const delta = round2(a.times(b).div(100));
    const res = round2(a.plus(delta));
    return { ok: true, result: res.toNumber(), delta: delta.toNumber(), formula: `${a} + (${b}% of ${a}) = ${res}` };
  }
  if (mode === 'decrease') {
    const delta = round2(a.times(b).div(100));
    const res = round2(a.minus(delta));
    return { ok: true, result: res.toNumber(), delta: delta.toNumber(), formula: `${a} - (${b}% of ${a}) = ${res}` };
  }
  return { ok: false, error: 'Unknown percentage mode.' };
}

// 5. Loan EMI Calculator (handles 0% rate!)
export function calculateLoanEmi({ principal, annualRate = 0, months = 12 }) {
  const P = toDecimal(principal);
  const R = toDecimal(annualRate);
  const nDec = toDecimal(months);

  if (!P || P.lte(0)) return { ok: false, error: 'Principal must be greater than zero.' };
  if (!R || R.isNegative() || R.gt(100)) return { ok: false, error: 'Annual interest rate must be between 0% and 100%.' };
  if (!nDec || !nDec.isInteger() || nDec.lt(1) || nDec.gt(600)) {
    return { ok: false, error: 'Tenure must be a whole number of months (1–600).' };
  }

  const n = nDec.toNumber();
  let emiExact;
  const r = R.div(1200); // monthly rate

  if (r.isZero()) {
    emiExact = P.div(n);
  } else {
    const onePlusR = r.plus(1);
    const pow = onePlusR.pow(n);
    emiExact = P.times(r).times(pow).div(pow.minus(1));
  }

  const emi = round2(emiExact);
  let balance = P;
  const schedule = [];
  let totalInterest = new Decimal(0);
  let totalPayment = new Decimal(0);

  for (let m = 1; m <= n; m++) {
    const interest = r.isZero() ? new Decimal(0) : round2(balance.times(r));
    let principalPart = round2(emi.minus(interest));
    let payment = emi;
    if (m === n || principalPart.gt(balance)) {
      principalPart = round2(balance);
      payment = round2(principalPart.plus(interest));
    }
    balance = round2(Decimal.max(0, balance.minus(principalPart)));
    totalInterest = totalInterest.plus(interest);
    totalPayment = totalPayment.plus(payment);

    schedule.push({
      month: m,
      payment: payment.toNumber(),
      principal: principalPart.toNumber(),
      interest: interest.toNumber(),
      balance: balance.toNumber(),
    });
  }

  const csv = [
    'Month,EMI,Principal,Interest,Remaining Balance',
    ...schedule.map((row) => `${row.month},${row.payment},${row.principal},${row.interest},${row.balance}`),
  ].join('\n');

  return {
    ok: true,
    principal: round2(P).toNumber(),
    annualRate: Number(R),
    months: n,
    emi: emi.toNumber(),
    totalInterest: round2(totalInterest).toNumber(),
    totalPayment: round2(totalPayment).toNumber(),
    schedule,
    csv,
  };
}

// 6. Salary Calculator (no hardcoded tax slabs!)
export function calculateSalary({ earnings = [], deductions = [] }) {
  let grossMonthly = new Decimal(0);
  for (const item of earnings) {
    const v = toDecimal(item.amount, new Decimal(0));
    if (v.isNegative()) return { ok: false, error: `Earning "${item.name}" cannot be negative.` };
    grossMonthly = grossMonthly.plus(v);
  }
  let deductionsMonthly = new Decimal(0);
  for (const item of deductions) {
    const v = toDecimal(item.amount, new Decimal(0));
    if (v.isNegative()) return { ok: false, error: `Deduction "${item.name}" cannot be negative.` };
    deductionsMonthly = deductionsMonthly.plus(v);
  }
  const netMonthly = round2(grossMonthly.minus(deductionsMonthly));
  return {
    ok: true,
    grossMonthly: round2(grossMonthly).toNumber(),
    grossAnnual: round2(grossMonthly.times(12)).toNumber(),
    deductionsMonthly: round2(deductionsMonthly).toNumber(),
    deductionsAnnual: round2(deductionsMonthly.times(12)).toNumber(),
    netMonthly: netMonthly.toNumber(),
    netAnnual: round2(netMonthly.times(12)).toNumber(),
  };
}

function parseIsoDateUtc(str) {
  const m = String(str || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return { y, mo, d, dt };
}

function daysInMonth(year, month1Based) {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

// 7. Age Calculator (leap-day safe)
export function calculateAge(dobStr, asOfStr) {
  const dob = parseIsoDateUtc(dobStr);
  const asOf = parseIsoDateUtc(asOfStr || new Date().toISOString().slice(0, 10));
  if (!dob || !asOf) return { ok: false, error: 'Enter valid dates (YYYY-MM-DD).' };
  if (dob.dt.getTime() > asOf.dt.getTime()) {
    return { ok: false, error: 'Date of birth cannot be after the target date.' };
  }

  let years = asOf.y - dob.y;
  let months = asOf.mo - dob.mo;
  let days = asOf.d - dob.d;

  if (days < 0) {
    months -= 1;
    const prevMonth = asOf.mo === 1 ? 12 : asOf.mo - 1;
    const prevYear = asOf.mo === 1 ? asOf.y - 1 : asOf.y;
    days += daysInMonth(prevYear, prevMonth);
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.round((asOf.dt.getTime() - dob.dt.getTime()) / 86400000);

  // Next birthday (leap-day births celebrate Feb 28 in non-leap years)
  const makeBirthday = (year) => {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const day = dob.mo === 2 && dob.d === 29 && !isLeap ? 28 : dob.d;
    return new Date(Date.UTC(year, dob.mo - 1, day));
  };
  let nextBday = makeBirthday(asOf.y);
  if (nextBday.getTime() <= asOf.dt.getTime()) {
    nextBday = makeBirthday(asOf.y + 1);
  }
  const daysToNextBirthday = Math.round((nextBday.getTime() - asOf.dt.getTime()) / 86400000);

  return {
    ok: true,
    years,
    months,
    days,
    totalDays,
    nextBirthday: nextBday.toISOString().slice(0, 10),
    daysToNextBirthday,
  };
}

// 8. Date Difference Calculator
export function calculateDateDifference(startStr, endStr, { includeEnd = false, weekendDays = [0, 6] } = {}) {
  const s = parseIsoDateUtc(startStr);
  const e = parseIsoDateUtc(endStr);
  if (!s || !e) return { ok: false, error: 'Enter valid start and end dates (YYYY-MM-DD).' };

  const reversed = e.dt.getTime() < s.dt.getTime();
  const startDt = reversed ? e.dt : s.dt;
  const endDt = reversed ? s.dt : e.dt;

  const rawDays = Math.round((endDt.getTime() - startDt.getTime()) / 86400000);
  const totalDays = rawDays + (includeEnd ? 1 : 0);
  const weeks = Number((totalDays / 7).toFixed(2));
  const monthsApprox = Number((totalDays / 30.4375).toFixed(2));

  // Business days
  const weekendSet = new Set(weekendDays);
  let businessDays = 0;
  const cursor = new Date(startDt.getTime());
  const limit = includeEnd ? endDt.getTime() : endDt.getTime() - 86400000;
  // Guard huge spans (>100 years)
  if (totalDays <= 36600) {
    while (cursor.getTime() <= limit) {
      if (!weekendSet.has(cursor.getUTCDay())) businessDays++;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  } else {
    businessDays = null;
  }

  return {
    ok: true,
    reversed,
    totalDays,
    weeks,
    monthsApprox,
    businessDays,
  };
}

// 9. Time Zone Converter (Intl API, DST-safe)
export const COMMON_TIMEZONES = [
  { id: 'Asia/Kolkata', label: 'India (Mumbai / Delhi)' },
  { id: 'Asia/Dubai', label: 'Dubai (UAE)' },
  { id: 'UTC', label: 'UTC' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Europe/Berlin', label: 'Berlin / Paris' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'America/Los_Angeles', label: 'Los Angeles' },
  { id: 'Asia/Singapore', label: 'Singapore' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Australia/Sydney', label: 'Sydney' },
];

function getTzOffsetMs(utcDate, timeZone) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(dtf.formatToParts(utcDate).map((p) => [p.type, p.value]));
  const hour = parts.hour === '24' ? 0 : Number(parts.hour);
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), hour, Number(parts.minute), Number(parts.second));
  return asUtc - utcDate.getTime();
}

export function convertTimeZone(dateTimeStr, sourceZone = 'Asia/Kolkata', targetZones = ['Asia/Dubai', 'UTC', 'Europe/London', 'America/New_York']) {
  const m = String(dateTimeStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})$/);
  if (!m) return { ok: false, error: 'Enter date & time as YYYY-MM-DD HH:MM.' };

  const guessUtc = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0));
  const off1 = getTzOffsetMs(guessUtc, sourceZone);
  const adjusted = new Date(guessUtc.getTime() - off1);
  // Refine once for DST transition boundary accuracy
  const off2 = getTzOffsetMs(adjusted, sourceZone);
  const instant = new Date(guessUtc.getTime() - off2);

  const fmtZone = (zone) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZoneName: 'short',
      })
        .formatToParts(instant)
        .map((p) => [p.type, p.value])
    );
    return {
      zone,
      date: `${parts.year}-${parts.month}-${parts.day}`,
      time: `${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}`,
      tzName: parts.timeZoneName || '',
    };
  };

  return {
    ok: true,
    isoUtc: instant.toISOString(),
    source: fmtZone(sourceZone),
    targets: targetZones.map(fmtZone),
  };
}

// 10. Payment QR (UPI link)
export function validateUpiId(id) {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(String(id || '').trim());
}

export function buildUpiLink({ upiId, name = '', amount = '', note = '' }) {
  const pa = String(upiId || '').trim();
  if (!validateUpiId(pa)) {
    return { ok: false, error: 'Enter a valid UPI ID (e.g. merchant@okaxis).' };
  }
  const params = new URLSearchParams();
  params.set('pa', pa);
  if (name.trim()) params.set('pn', name.trim());
  if (amount !== '' && amount !== null && amount !== undefined) {
    const amt = toDecimal(amount);
    if (!amt || amt.lte(0)) return { ok: false, error: 'Amount must be greater than zero.' };
    params.set('am', round2(amt).toFixed(2));
  }
  params.set('cu', 'INR');
  if (note.trim()) params.set('tn', note.trim());
  return { ok: true, uri: `upi://pay?${params.toString()}` };
}

// 11. Barcode check-digit validation
export function computeEan13CheckDigit(twelveDigits) {
  const s = String(twelveDigits || '').trim();
  if (!/^\d{12}$/.test(s)) return null;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

export function computeUpcACheckDigit(elevenDigits) {
  const s = String(elevenDigits || '').trim();
  if (!/^\d{11}$/.test(s)) return null;
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += Number(s[i]) * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

export function validateBarcode(format, value) {
  const raw = String(value || '').trim();
  if (!raw) return { ok: false, error: 'Enter barcode data.' };

  if (format === 'EAN13') {
    if (/^\d{12}$/.test(raw)) {
      const check = computeEan13CheckDigit(raw);
      return { ok: true, value: `${raw}${check}`, checkDigit: check };
    }
    if (/^\d{13}$/.test(raw)) {
      const expected = computeEan13CheckDigit(raw.slice(0, 12));
      if (Number(raw[12]) !== expected) {
        return { ok: false, error: `Invalid EAN-13 check digit. Expected ${expected}, got ${raw[12]}.` };
      }
      return { ok: true, value: raw, checkDigit: expected };
    }
    return { ok: false, error: 'EAN-13 requires 12 digits (auto check digit) or 13 valid digits.' };
  }

  if (format === 'UPC') {
    if (/^\d{11}$/.test(raw)) {
      const check = computeUpcACheckDigit(raw);
      return { ok: true, value: `${raw}${check}`, checkDigit: check };
    }
    if (/^\d{12}$/.test(raw)) {
      const expected = computeUpcACheckDigit(raw.slice(0, 11));
      if (Number(raw[11]) !== expected) {
        return { ok: false, error: `Invalid UPC check digit. Expected ${expected}, got ${raw[11]}.` };
      }
      return { ok: true, value: raw, checkDigit: expected };
    }
    return { ok: false, error: 'UPC-A requires 11 digits (auto check digit) or 12 valid digits.' };
  }

  if (format === 'CODE39') {
    if (!/^[0-9A-Z\-. $/+%]+$/.test(raw)) {
      return { ok: false, error: 'CODE39 allows only uppercase A–Z, digits 0–9, and - . $ / + % space.' };
    }
    return { ok: true, value: raw };
  }

  return { ok: true, value: raw };
}

// 12. Expense Calculator summary & CSV helpers
export function summarizeExpenses(items = []) {
  let total = new Decimal(0);
  const byCategory = new Map();
  for (const item of items) {
    const amt = toDecimal(item.amount, new Decimal(0));
    if (amt.isNegative()) continue;
    total = total.plus(amt);
    const cat = (item.category || 'Other').trim() || 'Other';
    byCategory.set(cat, (byCategory.get(cat) || new Decimal(0)).plus(amt));
  }
  const categories = [...byCategory.entries()]
    .map(([category, dec]) => ({
      category,
      amount: round2(dec).toNumber(),
      percent: total.isZero() ? 0 : round2(dec.div(total).times(100)).toNumber(),
    }))
    .sort((a, b) => b.amount - a.amount);

  const csv = [
    'Date,Description,Category,Amount',
    ...items.map(
      (it) =>
        `${it.date || ''},"${String(it.description || '').replace(/"/g, '""')}","${String(
          it.category || 'Other'
        ).replace(/"/g, '""')}",${round2(toDecimal(it.amount, new Decimal(0))).toFixed(2)}`
    ),
  ].join('\n');

  return { total: round2(total).toNumber(), categories, count: items.length, csv };
}
