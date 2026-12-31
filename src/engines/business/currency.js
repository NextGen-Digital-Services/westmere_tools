import Decimal from 'decimal.js';
import { toDecimal, round2 } from './money';

const CACHE_KEY = 'westmere-currency-rates-v1';

export const CURRENCY_LIST = [
  'INR', 'AED', 'USD', 'EUR', 'GBP', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD',
  'SGD', 'AUD', 'CAD', 'JPY', 'CNY', 'CHF', 'NZD', 'ZAR', 'MYR', 'THB',
];

export function readCachedRates() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.rates ? parsed : null;
  } catch {
    return null;
  }
}

export async function fetchExchangeRates(base = 'USD') {
  const url = `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.result !== 'success' || !data.rates) {
      throw new Error('Exchange-rate API returned an invalid response.');
    }
    const payload = {
      base: data.base_code || base,
      rates: data.rates,
      rateDate: data.time_last_update_utc || new Date().toUTCString(),
      fetchedAt: new Date().toISOString(),
      attribution: 'Rates by ExchangeRate-API (open.er-api.com)',
      offline: false,
    };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch {}
    return { ok: true, ...payload };
  } catch (err) {
    const cached = readCachedRates();
    if (cached) {
      return {
        ok: true,
        ...cached,
        offline: true,
        warning: `Offline or API unreachable (${err.message}). Showing last cached rates from ${cached.rateDate}.`,
      };
    }
    return {
      ok: false,
      offline: true,
      error: `Could not reach open.er-api.com (${err.message}) and no cached rates are stored yet.`,
    };
  }
}

export function convertCurrencyAmount(amount, from, to, ratesData) {
  const amt = toDecimal(amount);
  if (!amt || amt.isNegative()) return { ok: false, error: 'Enter a valid non-negative amount.' };
  const rates = ratesData?.rates;
  if (!rates || !rates[from] || !rates[to]) {
    return { ok: false, error: `Rate unavailable for ${from} → ${to}.` };
  }
  const baseAmt = amt.div(new Decimal(rates[from]));
  const result = baseAmt.times(new Decimal(rates[to]));
  const unitRate = new Decimal(rates[to]).div(new Decimal(rates[from]));
  return {
    ok: true,
    result: round2(result).toNumber(),
    unitRate: unitRate.toDecimalPlaces(6).toNumber(),
  };
}
