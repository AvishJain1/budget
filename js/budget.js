// The envelope sums. Pure functions over the saved state, no DOM.
import { pad, uid, addDays } from './dates.js';

export const IN = 'in'; // the "envelope" of money that arrives
export const emptyState = () => ({ v: 1, currency: 'INR', accounts: [{ id: 'main', name: 'Current account' }], worth: [], groups: ['Bills', 'Every day', 'Putting by'], envelopes: [], txns: [], assigned: {}, repeats: [], sample: false, settings: { theme: 'auto' } });
export const monthOf = (date) => date.slice(0, 7);
export function addMonths(m, n) { const [y, k] = m.split('-').map(Number); const t = y * 12 + k - 1 + n; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; }
export const monthsBetween = (a, b) => { const f = (m) => { const [y, k] = m.split('-').map(Number); return y * 12 + k; }; return f(b) - f(a); };

export const balance = (s, acct) => s.txns.reduce((n, t) => n + (!acct || t.acct === acct ? t.amount : 0) + (t.to && (!acct || t.to === acct) ? -t.amount : 0), 0);

/** A payment as one line per envelope. Split payments have several, and they always add up to the whole. */
export const lines = (t) => (t.parts?.length ? t.parts.map((p) => ({ ...t, env: p.env, amount: p.amount })) : [t]);

/** Things outside the budget: what you own and what you owe, each with a value that can change over time. */
export function valueAt(item, month) { let best = null; for (const v of item.values) if (monthOf(v.date) <= month && (!best || v.date >= best.date)) best = v; return best ? (item.kind === 'owe' ? -best.amount : best.amount) : 0; }
export function setValue(item, date, amount) { item.values = [...item.values.filter((v) => v.date !== date), { date, amount }].sort((a, b) => (a.date < b.date ? -1 : 1)); }
export function netWorth(s, month) {
  const cash = balance({ txns: s.txns.filter((t) => monthOf(t.date) <= month) }); const items = (s.worth || []).map((x) => valueAt(x, month));
  return { cash, own: items.filter((n) => n > 0).reduce((a, b) => a + b, 0), owe: items.filter((n) => n < 0).reduce((a, b) => a - b, 0), total: items.reduce((a, b) => a + b, cash) };
}

/** What an envelope still needs this month to be on track for its goal. */
export function need(env, assigned, carry, month) {
  const g = env.goal;
  if (!g) return 0;
  if (g.type === 'month') return Math.max(0, g.amount - assigned);
  const left = monthsBetween(month, g.by) + 1;
  if (left < 1) return Math.max(0, g.amount - carry - assigned);
  return Math.max(0, Math.ceil(Math.max(0, g.amount - carry) / left) - assigned);
}

/** Everything the budget page shows for a month. */
export function overview(s, month) {
  const rows = new Map(s.envelopes.map((e) => [e.id, { env: e, assigned: 0, spent: 0, carry: 0, available: 0, need: 0 }]));
  let ready = 0; let income = 0; let spent = 0; const unsorted = [];
  for (const t of s.txns.flatMap(lines)) {
    const m = monthOf(t.date);
    if (t.to || m > month) continue;
    if (t.env === IN) { ready += t.amount; if (m === month) income += t.amount; continue; }
    if (m === month) spent -= t.amount;
    const r = rows.get(t.env);
    if (!r) { unsorted.push(t); continue; }
    if (m === month) r.spent -= t.amount; else r.carry += t.amount;
  }
  for (const [m, by] of Object.entries(s.assigned)) for (const [id, n] of Object.entries(by)) {
    const r = rows.get(id);
    if (!r) continue;
    ready -= n; // money promised to a later month is spoken for too
    if (m === month) r.assigned += n; else if (m < month) r.carry += n;
  }
  for (const r of rows.values()) { r.available = r.carry + r.assigned - r.spent; r.need = need(r.env, r.assigned, r.carry, month); }
  return { month, ready, income, spent, unsorted, rows: [...rows.values()], needed: [...rows.values()].reduce((n, r) => n + r.need, 0) };
}

export function assign(s, month, env, amount) {
  const m = s.assigned[month] ||= {};
  if (amount) m[env] = amount; else delete m[env];
}
/** Move money between envelopes. "ready" is the unassigned pot. */
export function move(s, month, from, to, amount) {
  const now = (id) => s.assigned[month]?.[id] || 0;
  if (from !== 'ready') assign(s, month, from, now(from) - amount);
  if (to !== 'ready') assign(s, month, to, now(to) + amount);
}
/** Top envelopes up to their goals, in order, until the money runs out. Returns what was assigned. */
export function fillGoals(s, month) {
  const o = overview(s, month);
  let left = Math.max(0, o.ready);
  let total = 0;
  for (const r of o.rows) { const n = Math.min(left, r.need); if (!n) continue; assign(s, month, r.env.id, r.assigned + n); left -= n; total += n; }
  return total;
}

/* ---------- Repeating payments ---------- */
/** The nth date from a start. Counted from the start each time, so 31 January gives 28 February and then 31 March. */
export function nth(start, every, n) {
  if (every === 'week') return addDays(start, 7 * n);
  if (every === 'fortnight') return addDays(start, 14 * n);
  const m = addMonths(monthOf(start), every === 'year' ? 12 * n : n);
  const last = new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();
  return `${m}-${pad(Math.min(Number(start.slice(8)), last))}`;
}
export const nextDate = (r) => nth(r.start, r.every, r.n);
export function postRepeats(s, today) {
  let count = 0;
  for (const r of s.repeats) while (nextDate(r) <= today && count < 500) {
    const { payee, env, amount, acct, note, parts } = r;
    s.txns.push({ id: uid(), date: nextDate(r), payee, env, amount, acct, note, rep: r.id, ...(parts ? { parts: parts.map((p) => ({ ...p })) } : {}) });
    r.n += 1; count += 1;
  }
  return count;
}
/** The envelope this payee went into last time. */
export const guessEnvelope = (s, payee) => { const k = payee.trim().toLowerCase(); if (!k) return undefined; let best; for (const t of s.txns) if (t.env && t.payee.toLowerCase() === k && (!best || t.date >= best.date)) best = t; return best?.env; };

/** Spending by envelope for a month, beside the average of the three months before it. */
export function spending(s, month) {
  const o = overview(s, month);
  const before = [1, 2, 3].map((n) => overview(s, addMonths(month, -n))).filter((x) => x.spent > 0 || x.income > 0);
  return o.rows.map((r) => ({ env: r.env, spent: r.spent, usual: before.length ? Math.round(before.reduce((n, x) => n + x.rows.find((y) => y.env.id === r.env.id).spent, 0) / before.length) : null })).filter((r) => r.spent > 0 || r.usual > 0).sort((a, b) => b.spent - a.spent);
}

/* ---------- Example data ---------- */
export function sample(today, currency = 'GBP') {
  const s = { ...emptyState(), currency, sample: true, accounts: [{ id: 'main', name: 'Current account' }, { id: 'save', name: 'Savings' }] };
  const now = monthOf(today);
  const E = (id, name, group, goal) => ({ id, name, group, goal });
  const each = (n) => ({ type: 'month', amount: n * 100 });
  s.envelopes = [E('rent', 'Rent', 'Bills', each(925)), E('power', 'Electricity and gas', 'Bills', each(110)), E('phone', 'Phone', 'Bills', each(18)), E('food', 'Groceries', 'Every day', each(320)), E('bus', 'Getting around', 'Every day', each(90)), E('out', 'Eating out', 'Every day', each(120)), E('home', 'Things for the flat', 'Every day', each(60)),
    E('trip', 'Lisbon', 'Putting by', { type: 'by', amount: 120000, by: addMonths(now, 3) }), E('rain', 'Rainy day', 'Putting by', each(250)), E('gifts', 'Presents', 'Putting by', each(35))];
  let k = 7; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  const add = (date, payee, env, amount, x = {}) => { if (date <= today) s.txns.push({ id: `s${s.txns.length}`, date, payee, env, amount, acct: 'main', note: '', ...x }); };
  const first = addMonths(now, -5);
  add(`${first}-01`, 'Starting balance', IN, 46000);
  for (let i = 0; i < 6; i++) {
    const m = addMonths(first, i); const day = (d) => `${m}-${pad(d)}`;
    const last = new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();
    add(day(1), 'Salary', IN, 203000); add(day(1), 'Harbour Lettings', 'rent', -92500); add(day(4), 'Brightwell Energy', 'power', -(8200 + Math.round(rnd() * 2600))); add(day(6), 'Pocket Mobile', 'phone', -1800);
    for (let d = 2 + Math.floor(rnd() * 3); d <= last; d += 4 + Math.floor(rnd() * 3)) add(day(d), ['Corner Greens', 'Marlow’s Market', 'Marlow’s Market'][Math.floor(rnd() * 3)], 'food', -(3600 + Math.round(rnd() * 4300)));
    for (let d = 3; d <= last; d += 7) add(day(d), 'City Buses', 'bus', -1850);
    for (let d = 5 + Math.floor(rnd() * 3); d <= last; d += 8 + Math.floor(rnd() * 4)) add(day(d), ['Pho Lane', 'The Copper Kettle', 'Luca’s Pizza'][Math.floor(rnd() * 3)], 'out', -(1250 + Math.round(rnd() * 3300)));
    if (i % 2) add(day(9), 'Hale & Sons Hardware', 'home', -(1900 + Math.round(rnd() * 5200)));
    if (i % 3 === 1) add(day(17), 'Paper Moon Books', 'gifts', -2640);
    add(day(2), 'To savings', null, -30000, { to: 'save' });
    s.assigned[m] = { rent: 92500, power: 11000, phone: 1800, food: 32000, bus: 9000, out: 12000, home: 6000, ...(i < 5 ? { trip: 16000, rain: 25000, gifts: 3500 } : {}) };
  }
  const shop = s.txns.filter((t) => t.env === 'food').at(-2); if (shop) { const x = Math.round(shop.amount * 0.3 / 100) * 100; Object.assign(shop, { env: null, parts: [{ env: 'food', amount: shop.amount - x }, { env: 'gifts', amount: x }] }); }
  s.worth = [{ id: 'w1', name: 'Scooter', kind: 'own', values: [{ date: `${first}-01`, amount: 210000 }, { date: `${addMonths(first, 3)}-01`, amount: 195000 }] }, { id: 'w2', name: 'Student loan', kind: 'owe', values: Array.from({ length: 6 }, (_, i) => ({ date: `${addMonths(first, i)}-01`, amount: 480000 - i * 12000 })) }];
  s.repeats = [['Salary', IN, 203000, 1], ['Harbour Lettings', 'rent', -92500, 1], ['Pocket Mobile', 'phone', -1800, 6]].map(([payee, env, amount, d], i) => { const r = { id: `r${i}`, payee, env, amount, acct: 'main', note: '', every: 'month', start: `${first}-${pad(d)}`, n: 0 }; while (nextDate(r) <= today) r.n += 1; return r; });
  return currency === 'INR' ? rupees(s) : s;
}
/** The same example at Indian prices. */
function rupees(s) {
  const k = (n) => Math.sign(n) * Math.round(Math.abs(n) / 40) * 1000; s.envelopes.forEach((e) => { e.goal.amount = k(e.goal.amount); }); s.txns.forEach((t) => { if (t.parts) { t.parts.forEach((p) => { p.amount = k(p.amount); }); t.amount = t.parts.reduce((n, p) => n + p.amount, 0); } else t.amount = k(t.amount); });
  s.repeats.forEach((r) => { r.amount = k(r.amount); }); for (const m of Object.values(s.assigned)) for (const id of Object.keys(m)) m[id] = k(m[id]); s.worth.forEach((w) => w.values.forEach((v) => { v.amount = k(v.amount); })); s.envelopes.find((e) => e.id === 'trip').name = 'Goa'; return s;
}
