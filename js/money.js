// Money is always a whole number of the smallest unit (pence, cents), never a float.
export const CURRENCIES = ['INR', 'GBP', 'EUR', 'USD', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'JPY', 'SGD', 'ZAR', 'BRL'];
const cache = {};
// Rupees are grouped in lakhs for English readers too: ₹1,25,000.
const place = (cur) => (cur === 'INR' && /^en/i.test(globalThis.navigator?.language || 'en') ? 'en-IN' : undefined);
const nf = (cur, whole) => (cache[cur + whole] ||= new Intl.NumberFormat(place(cur), { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', ...(whole ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {}) }));
export const digits = (cur) => nf(cur, false).resolvedOptions().maximumFractionDigits;
export const money = (n, cur) => nf(cur, false).format(n / 10 ** digits(cur));
export const short = (n, cur) => nf(cur, true).format(n / 10 ** digits(cur));
export const plainAmount = (n, d) => { const s = String(Math.abs(n)).padStart(d + 1, '0'); return (n < 0 ? '-' : '') + (d ? `${s.slice(0, -d)}.${s.slice(-d)}` : s); };

/** Read an amount however it was written: "1,234.56", "1.234,56", "(12.00)", "£5", "-3". Null when it isn't one. */
export function parseMoney(text, d = 2) {
  let t = String(text ?? '').trim();
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  t = t.replace(/[\u2212\u2013]/g, '-').replace(/[^\d.,-]/g, '');
  if (/^-|-$/.test(t)) { neg = !neg; t = t.replace(/^-|-$/, ''); }
  if (!/\d/.test(t) || t.includes('-')) return null;
  const last = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  let whole = t; let frac = '';
  if (last >= 0) {
    const after = t.length - last - 1;
    const mark = t[last];
    const both = t.includes('.') && t.includes(',');
    const many = t.split(mark).length > 2;
    // One mark with exactly three digits after it is a thousands mark: 1,234.
    if (both || (!many && (after !== 3 || last === 0 || d === 3))) { whole = t.slice(0, last); frac = t.slice(last + 1); }
  }
  whole = whole.replace(/[.,]/g, '');
  if (/[.,]/.test(frac)) return null;
  const n = Math.round(Number(`${whole || 0}.${frac || 0}`) * 10 ** d);
  return Number.isSafeInteger(n) ? (neg ? -n || 0 : n) : null;
}
/** The assign box takes "250", "+20" or "-15". The last two change what is there. */
export function applyEntry(text, now, d = 2) {
  const t = String(text).trim();
  if (!t) return 0;
  const n = parseMoney(t.replace(/^\+/, ''), d);
  return n === null ? null : /^[+-]/.test(t) ? now + n : n;
}
