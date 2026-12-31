import Decimal from 'decimal.js';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', major: 'Rupee', majorPlural: 'Rupees', minor: 'Paisa', minorPlural: 'Paise', locale: 'en-IN', system: 'indian' },
  AED: { code: 'AED', symbol: 'AED ', major: 'Dirham', majorPlural: 'Dirhams', minor: 'Fils', minorPlural: 'Fils', locale: 'en-AE', system: 'international' },
  USD: { code: 'USD', symbol: '$', major: 'Dollar', majorPlural: 'Dollars', minor: 'Cent', minorPlural: 'Cents', locale: 'en-US', system: 'international' },
};

const MAX_ABS = new Decimal('1000000000000'); // 1 trillion safety cap

export function toDecimal(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    const cleaned = String(value).replace(/,/g, '').trim();
    if (!cleaned) return fallback;
    const d = new Decimal(cleaned);
    if (!d.isFinite()) return fallback;
    if (d.abs().gt(MAX_ABS)) return fallback;
    return d;
  } catch {
    return fallback;
  }
}

export function round2(d) {
  return new Decimal(d).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function formatMoney(value, { currency = 'INR', format = 'auto', decimals = 2 } = {}) {
  const d = value instanceof Decimal ? value : toDecimal(value, new Decimal(0));
  const fixed = d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);
  const meta = CURRENCIES[currency] || CURRENCIES.INR;
  const style = format === 'auto' ? meta.system : format;
  const locale = style === 'indian' ? 'en-IN' : 'en-US';
  const numStr = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(fixed.toFixed(decimals)));
  return `${meta.symbol}${numStr}`;
}

export function formatNumber(value, { format = 'international', decimals = 2 } = {}) {
  const d = value instanceof Decimal ? value : toDecimal(value, new Decimal(0));
  const locale = format === 'indian' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP)));
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function wordsUnder100(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function wordsUnder1000(n) {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (!h) return wordsUnder100(rem);
  if (!rem) return `${ONES[h]} Hundred`;
  return `${ONES[h]} Hundred ${wordsUnder100(rem)}`;
}

function integerToWordsIndian(num) {
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const parts = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${integerToWordsIndian(crore)} Crore`);
  if (lakh) parts.push(`${wordsUnder100(lakh)} Lakh`);
  if (thousand) parts.push(`${wordsUnder100(thousand)} Thousand`);
  if (n) parts.push(wordsUnder1000(n));
  return parts.join(' ');
}

function integerToWordsInternational(num) {
  if (num === 0) return 'Zero';
  let n = Math.floor(Math.abs(num));
  const scales = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];
  const parts = [];
  let idx = 0;
  while (n > 0) {
    const chunk = n % 1000;
    if (chunk) {
      const label = scales[idx];
      parts.unshift(label ? `${wordsUnder1000(chunk)} ${label}` : wordsUnder1000(chunk));
    }
    n = Math.floor(n / 1000);
    idx++;
  }
  return parts.join(' ');
}

export function amountInWords(value, currency = 'INR') {
  const d = round2(toDecimal(value, new Decimal(0)));
  const negative = d.isNegative();
  const abs = d.abs();
  const majorInt = abs.floor().toNumber();
  const minorInt = abs.minus(majorInt).times(100).round().toNumber();
  const meta = CURRENCIES[currency] || CURRENCIES.INR;

  const toWords = meta.system === 'indian' ? integerToWordsIndian : integerToWordsInternational;
  const majorLabel = majorInt === 1 ? meta.major : meta.majorPlural;
  const minorLabel = minorInt === 1 ? meta.minor : meta.minorPlural;

  let text = `${toWords(majorInt)} ${majorLabel}`;
  if (minorInt > 0) {
    text += ` and ${toWords(minorInt)} ${minorLabel}`;
  }
  if (negative) text = `Minus ${text}`;
  return `${text} Only`;
}
