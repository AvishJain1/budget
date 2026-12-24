// Bank statements in, spreadsheets out.
import { parseMoney } from './money.js';
import { pad } from './dates.js';

export function parseCSV(text) {
  const t = text.replace(/^\uFEFF/, '');
  const head = t.split(/\r?\n/, 1)[0];
  const sep = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** order is "dmy" or "mdy", used only when the date itself doesn't settle it. */
export function parseDate(text, order = 'dmy') {
  const t = String(text).trim().toLowerCase();
  let y; let m; let d; let x;
  if ((x = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) [, y, m, d] = x.map(Number);
  else if ((x = t.match(/^(\d{1,2})[-\s/.]([a-z]{3})[a-z]*[-\s/.,]+(\d{2,4})/))) { d = +x[1]; m = MONTHS.indexOf(x[2]) + 1; y = +x[3]; }
  else if ((x = t.match(/^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/))) { d = +x[2]; m = MONTHS.indexOf(x[1]) + 1; y = +x[3]; }
  else if ((x = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) { [, d, m, y] = x.map(Number); if (m > 12 || (order === 'mdy' && d <= 12)) [d, m] = [m, d]; }
  else return null;
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > new Date(y, m, 0).getDate()) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}
/** Work out which column is which from the headings. -1 when there's no such column. */
export function guessColumns(head) {
  const find = (...res) => { for (const re of res) { const i = head.findIndex((x) => re.test(x)); if (i >= 0) return i; } return -1; };
  const out = { date: find(/^(transaction |posting |booking )?date$/i, /date|datum|fecha/i), payee: find(/payee|merchant|counter ?party|^name$/i, /description|details|narrative|memo|reference/i), amount: find(/^amount/i, /amount|value|betrag|importe/i), out: find(/paid out|money out|debit|withdraw/i), in: find(/paid in|money in|credit|deposit/i) };
  if (out.out >= 0 && out.in >= 0) out.amount = -1;
  return out;
}
/** Statement rows to payments. Rows that already exist are marked, so importing twice is safe. */
export function readRows(rows, cols, { order, digits = 2, existing = [] }) {
  const key = (t) => `${t.date}|${t.amount}|${t.payee.toLowerCase()}`;
  const have = new Map(); existing.forEach((t) => have.set(key(t), (have.get(key(t)) || 0) + 1));
  const good = []; let bad = 0; let dupes = 0;
  for (const r of rows) {
    const date = parseDate(r[cols.date] ?? '', order);
    const p = (i) => (i >= 0 ? parseMoney(r[i], digits) : null);
    const amount = cols.amount >= 0 ? p(cols.amount) : (Math.abs(p(cols.in) ?? 0) - Math.abs(p(cols.out) ?? 0)) || null;
    if (!date || !amount) { bad += 1; continue; }
    const t = { date, amount, payee: r[cols.payee] || 'Unknown' };
    const n = have.get(key(t));
    if (n) { have.set(key(t), n - 1); dupes += 1; } else good.push(t);
  }
  return { good, bad, dupes };
}
// A cell that starts with = or @ would run as a formula in a spreadsheet, so text cells get a leading quote.
const cell = (x) => { const t = String(x ?? ''); const safe = /^[=+\-@\t]/.test(t) ? `'${t}` : t; return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
export const toCSV = (rows) => rows.map((r) => r.map((x) => (x && x.num !== undefined ? x.num : cell(x))).join(',')).join('\r\n');
