import { $, $$, h, raw, render, icon, toast, sheet, menu, confirmSheet, promptSheet, download, pickFiles, applyTheme, segmented, isTyping, registerServiceWorker } from './ui.js';
import { createStore } from './store.js';
import { todayKey, uid, prettyDate, fmtDate, fromKey } from './dates.js';
import { chart } from './charts.js';
import { CURRENCIES, money, short, digits, parseMoney, applyEntry, plainAmount } from './money.js';
import { IN, emptyState, sample, monthOf, addMonths, balance, overview, assign, move, fillGoals, nextDate, postRepeats, guessEnvelope, spending, lines, valueAt, setValue, netWorth } from './budget.js';
import { parseCSV, guessColumns, readRows, toCSV } from './csv.js';
import { rosette, band } from './guilloche.js';
import { setupTour, tourRow } from './tour.js';
import { TOUR } from './steps.js';

const localCurrency = () => { const r = new Intl.Locale(navigator.language).maximize().region; return { GB: 'GBP', US: 'USD', IN: 'INR', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', JP: 'JPY', SG: 'SGD', ZA: 'ZAR', BR: 'BRL' }[r] || 'INR'; };
const store = createStore({ key: 'tuppence.v1', empty: () => sample(todayKey(), 'INR'), migrate: (st) => { st.worth ||= []; return st; } });
const S = () => store.get();
const M = (n) => money(n, S().currency);
const D = () => digits(S().currency);
const val = (n) => (n ? plainAmount(n, D()) : '');
const app = $('#app');
let month = monthOf(todayKey());
let q = ''; let acct = ''; let only = '';
const go = (path) => { if (location.hash !== `#/${path}`) history.pushState(null, '', `#/${path}`); route(); };
const undoToast = (msg) => toast(msg, { action: 'Undo', onAction: () => { store.undo(); route(); } });
const envName = (id) => (id === IN ? 'Money in' : S().envelopes.find((e) => e.id === id)?.name);
const envList = (t) => (t.parts?.length ? t.parts.map((p) => envName(p.env) || 'Decide later').join(' and ') : envName(t.env));
const needsEnv = (t) => !t.to && lines(t).some((x) => !envName(x.env));
const monthName = (m, o = { month: 'long', year: 'numeric' }) => fromKey(`${m}-01`).toLocaleDateString(undefined, o);

/* ---------- Pages ---------- */
function chrome(tab, body) {
  render(app, h`<div class="shell"><header class="top"><a class="brand" href="#/">Tuppence</a><nav class="tabs" aria-label="Pages">${[['', 'Budget', 'envelope'], ['money', 'Payments', 'list'], ['trends', 'Trends', 'chart']].map(([k, l, i]) => h`<a href="#/${k}" ${k === tab ? raw('aria-current="page"') : ''}>${icon(i)}${l}</a>`)}</nav><button class="btn primary" data-do="add">${icon('plus')}Payment</button><button class="icon-btn" data-do="settings" aria-label="Settings" title="Settings">${icon('gear')}</button></header><main>${body}</main></div>`);
}
const picker = (tag = 'h1') => h`<div class="month"><button class="icon-btn" data-month="-1" aria-label="Previous month">${icon('left')}</button>${raw(`<${tag}>`)}${monthName(month)}${raw(`</${tag}>`)}<button class="icon-btn" data-month="1" aria-label="Next month">${icon('right')}</button></div>`;

function envCard(r) {
  const g = r.env.goal; const full = Math.max(g?.amount || 0, r.available, r.carry + r.assigned, 1);
  const part = r.available > 0 ? r.available / full : 0;
  const line = r.available < 0 ? 'Overspent. Move some money in.' : r.need ? `Needs ${M(r.need)} more` : g?.type === 'by' ? `${Math.min(100, Math.floor((r.available / g.amount) * 100))}% of ${M(g.amount)} by ${monthName(g.by, { month: 'short' })}` : r.spent > 0 ? `${M(r.spent)} spent` : '';
  return h`<article class="env ${r.available < 0 ? 'over' : ''} ${part ? '' : 'none'}" style="--drop:${Math.round((1 - part) * 52)}px"><div class="cash">${raw(rosette(r.env.name))}</div><div class="front"><button data-env="${r.env.id}"><strong>${r.env.name}</strong><span class="left">${M(r.available)}</span><small>${line}</small></button><label>Assigned<input data-assign="${r.env.id}" value="${val(r.assigned)}" placeholder="${plainAmount(0, D())}" inputmode="decimal" autocomplete="off" aria-label="Assigned to ${r.env.name}"></label></div></article>`;
}
function budget() {
  const s = S(); const o = overview(s, month);
  const groups = s.groups.map((g) => [g, o.rows.filter((r) => r.env.group === g)]);
  const can = o.needed && o.ready > 0;
  chrome('', h`<section class="bill">${raw(band())}${raw(rosette('Tuppence', { lines: 12, steps: 300, cls: 'ros' }))}${picker()}<div class="wash"><div class="ready ${o.ready < 0 ? 'over' : ''}"><b>${M(o.ready)}</b><span>${o.ready > 0 ? 'ready to put in envelopes' : o.ready < 0 ? 'more in envelopes than you have. Take some back out.' : s.envelopes.length ? 'left over. All of it has a job.' : 'to put in envelopes. Add money you’ve received to begin.'}</span></div></div><div class="row wrap">${can ? h`<button class="btn" data-do="fill">Fill to goals</button>` : ''}${!o.rows.some((r) => r.assigned) && Object.keys(s.assigned[addMonths(month, -1)] || {}).length ? h`<button class="btn" data-do="copy">Same as last month</button>` : ''}<span class="wash" style="margin:-8px -24px;padding:8px 24px">${M(o.income)} in, ${M(o.spent)} spent</span></div></section>
    ${s.sample ? h`<div class="notice"><p>This is example money, so you can try things out.</p><button class="btn small primary" data-do="fresh">Start my own budget</button></div>` : ''}
    ${o.unsorted.length ? h`<div class="notice"><p>${o.unsorted.length} ${o.unsorted.length === 1 ? 'payment needs' : 'payments need'} an envelope.</p><button class="btn small" data-do="sort">Sort them out</button></div>` : ''}
    ${groups.map(([g, rows]) => h`<div class="ghead"><h2>${g}</h2><span class="num">${M(rows.reduce((n, r) => n + r.available, 0))} left</span></div><div class="envs">${rows.map(envCard)}<button class="addenv" data-new="${g}">${icon('plus')}New envelope</button></div>`)}`);
}
function payments() {
  const s = S();
  const soon = [...s.repeats].sort((a, b) => (nextDate(a) < nextDate(b) ? -1 : 1));
  chrome('money', h`<div class="accts">${s.accounts.map((a) => h`<button data-acct="${a.id}">${a.name}<b>${M(balance(s, a.id))}</b></button>`)}<button class="plus" data-do="account">${icon('plus')} Account</button></div>
    <div class="tools"><input type="search" id="q" value="${q}" placeholder="Search payee, envelope or amount" aria-label="Search payments"><select id="fe" aria-label="Envelope"><option value="">All envelopes</option><option value="none" ${only === 'none' ? 'selected' : ''}>Needs an envelope</option>${s.envelopes.map((e) => h`<option value="${e.id}" ${e.id === only ? 'selected' : ''}>${e.name}</option>`)}<option value="in" ${only === IN ? 'selected' : ''}>Money in</option></select>${s.accounts.length > 1 ? h`<select id="fa" aria-label="Account"><option value="">All accounts</option>${s.accounts.map((a) => h`<option value="${a.id}" ${a.id === acct ? 'selected' : ''}>${a.name}</option>`)}</select>` : ''}<button class="btn" data-do="import">${icon('upload')}Import a statement</button></div>
    <div id="list"></div>${soon.length ? h`<div class="ghead"><h2>Repeating</h2></div><div class="ledger">${soon.map((r) => h`<button data-rep="${r.id}"><b>${r.payee}</b><small>Next ${prettyDate(nextDate(r)).toLowerCase() === 'tomorrow' ? 'tomorrow' : prettyDate(nextDate(r))}, ${{ week: 'every week', fortnight: 'every two weeks', month: 'every month', year: 'every year' }[r.every]}</small><span class="amt ${r.amount > 0 ? 'in' : ''}">${r.amount > 0 ? '+' : ''}${M(r.amount)}</span></button>`)}</div>` : ''}`);
  drawList();
}
let shown = 80;
function drawList() {
  const s = S(); const w = q.trim().toLowerCase();
  const all = s.txns.filter((t) => (!acct || t.acct === acct || t.to === acct) && (!only || (only === 'none' ? needsEnv(t) : lines(t).some((x) => x.env === only))) && (!w || `${t.payee} ${envList(t) || ''} ${t.note || ''} ${plainAmount(Math.abs(t.amount), D())}`.toLowerCase().includes(w))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  let day = '';
  render($('#list'), all.length ? h`<div class="ledger">${all.slice(0, shown).map((t) => { const head = t.date !== day; day = t.date; const acc = s.accounts.find((a) => a.id === t.acct)?.name; return h`${head ? h`<h3>${prettyDate(t.date)}</h3>` : ''}<button data-txn="${t.id}"><b>${t.payee || 'No name'}</b><small>${t.to ? `${acc} to ${s.accounts.find((a) => a.id === t.to)?.name}` : envList(t) || h`<span class="un">Needs an envelope</span>`}${t.note ? `, ${t.note}` : ''}</small><span class="amt ${t.amount > 0 ? 'in' : ''}">${t.to ? M(Math.abs(t.amount)) : `${t.amount > 0 ? '+' : ''}${M(t.amount)}`}</span></button>`; })}</div>${all.length > shown ? h`<p style="margin:14px 0"><button class="btn" data-do="more">Show ${Math.min(80, all.length - shown)} more</button></p>` : ''}` : h`<div class="pane"><p>${s.txns.length ? 'No payment matches that.' : 'No payments yet. Add one, or import a statement from your bank.'}</p></div>`);
}
function trends() {
  const s = S(); const o = overview(s, month); const list = spending(s, month); const top = Math.max(1, ...list.map((r) => Math.max(r.spent, r.usual || 0)));
  const diff = o.income - o.spent; const now = month === monthOf(todayKey());
  chrome('trends', h`${picker()}<p class="big">${o.income || o.spent ? (diff >= 0 ? `You ${now ? 'have kept' : 'kept'} ${M(diff)} of the ${M(o.income)} that came in${now ? ' so far' : ''}.` : `You spent ${M(-diff)} more than came in.`) : 'Nothing recorded this month.'}</p>
    ${list.length ? h`<section class="pane"><h2>Where it went</h2>${list.some((r) => r.usual !== null) ? h`<p class="muted">The upright line marks your usual month, averaged over the three before.</p>` : ''}<div style="margin-top:12px">${list.map((r) => { const d = r.usual === null ? 0 : r.spent - r.usual; return h`<div class="hb"><span>${r.env.name}</span><span class="tr"><i style="width:${(r.spent / top) * 100}%"></i>${r.usual ? h`<u style="left:${(r.usual / top) * 100}%"></u>` : ''}</span><span class="num">${M(r.spent)}</span>${r.usual !== null && Math.abs(d) > Math.max(500, r.usual * 0.1) ? h`<small>${M(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than usual${now && d < 0 ? ' so far' : ''}</small>` : ''}</div>`; })}</div></section>` : ''}
    <section class="pane"><h2>Spending by month</h2><figure class="chart" id="c1"></figure></section><section class="pane"><h2>Net worth</h2>${worthRows()}<figure class="chart" id="c2"></figure></section>`);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(month, i - 11)).filter((m) => s.txns.some((t) => monthOf(t.date) <= m));
  const fmt = (n) => short(n, s.currency);
  if (!months.length) return;
  chart($('#c1'), { type: 'bar', rows: months.map((m) => { const v = Math.max(0, overview(s, m).spent); return { label: monthName(m, { month: 'short' }), value: v, tip: `${monthName(m)}: ${M(v)}` }; }), label: 'Spending by month', fmt });
  chart($('#c2'), { type: 'line', rows: months.map((m) => { const v = netWorth(s, m).total; return { label: monthName(m, { month: 'short' }), value: v, tip: `${monthName(m)}: ${M(v)}` }; }), label: 'Net worth at month end', fmt });
}

function worthRows() {
  const s = S(); const w = netWorth(s, month); const row = (name, n, id) => h`<${raw(id ? `button data-worth="${id}"` : 'div')} class="wr"><span>${name}</span><b class="num">${M(n)}</b></${raw(id ? 'button' : 'div')}>`;
  return h`<p class="big" style="margin:6px 0 10px">${M(w.total)}</p><div class="worth">${row('In your accounts', w.cash)}${s.worth.map((x) => row(x.name, valueAt(x, month), x.id))}</div><button class="btn small" data-do="worth" style="margin:12px 0 18px">${icon('plus')}Something you own or owe</button>`;
}
function worthSheet(id) {
  const x = S().worth.find((y) => y.id === id); const now = x?.values.at(-1);
  const sh = sheet({ title: x ? x.name : 'Something you own or owe', body: h`<form id="wf"><p class="muted">A house, a car, investments, a loan. These count towards your net worth and stay out of your envelopes.</p><label class="field"><span>Name</span><input name="name" required maxlength="40" autocomplete="off" value="${x?.name || ''}"></label><div class="two"><label class="field"><span>Which is it?</span><select name="kind"><option value="own">I own it</option><option value="owe" ${x?.kind === 'owe' ? 'selected' : ''}>I owe it</option></select></label><label class="field"><span>${x ? 'Worth now' : 'Amount'}</span><input name="n" inputmode="decimal" autocomplete="off" required value="${now ? val(now.amount) : ''}"></label></div>${x && x.values.length > 1 ? h`<p class="muted">Before: ${x.values.slice(0, -1).slice(-4).map((v) => `${M(v.amount)} (${prettyDate(v.date)})`).join(', ')}</p>` : ''}</form>`, foot: h`${x ? h`<button class="btn quiet push" type="button" data-del>Delete</button>` : ''}<button class="btn primary" form="wf">Save</button>` });
  const f = $('#wf', sh.el); (x ? f.n : f.elements.name).focus();
  f.addEventListener('submit', (e) => { e.preventDefault(); const n = parseMoney(f.n.value, D()); if (n === null || n < 0) { toast('Enter an amount'); f.n.focus(); return; } store.update((st) => { let y = st.worth.find((z) => z.id === id); if (!y) { y = { id: uid(), values: [] }; st.worth.push(y); } y.name = f.elements.name.value.trim(); y.kind = f.kind.value; if (n !== y.values.at(-1)?.amount) setValue(y, todayKey(), n); }); sh.close(); route(); undoToast('Saved'); });
  $('[data-del]', sh.el)?.addEventListener('click', () => { store.update((st) => { st.worth = st.worth.filter((y) => y.id !== id); }); sh.close(); route(); undoToast(`${x.name} deleted`); });
}

/* ---------- Sheets ---------- */
const envOptions = (sel, extra = '') => h`${extra}${S().groups.map((g) => h`<optgroup label="${g}">${S().envelopes.filter((e) => e.group === g).map((e) => h`<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${e.name}</option>`)}</optgroup>`)}`;
function payment(t) {
  const s = S(); let kind = t?.to ? 'move' : t?.amount > 0 ? 'got' : 'spent'; let touched = !!t;
  const sh = sheet({ title: t ? 'Edit payment' : 'New payment', body: h`<form id="pf"><div>${segmented('kind', kind, [['spent', 'Spent'], ['got', 'Received'], ...(s.accounts.length > 1 ? [['move', 'Transfer']] : [])])}</div>
    <label class="field amount-in"><span>Amount</span><input name="amount" inputmode="decimal" autocomplete="off" required value="${t ? val(Math.abs(t.amount)) : ''}" placeholder="${M(0)}"></label>
    <label class="field" data-not="move"><span>Who</span><input name="payee" list="payees" autocomplete="off" value="${t?.payee || ''}"><datalist id="payees">${[...new Set(s.txns.map((x) => x.payee))].map((p) => h`<option value="${p}"></option>`)}</datalist></label>
    <label class="field" data-not="move"><span>Envelope</span><select name="env">${envOptions(t?.env, h`<option value="">Decide later</option><option value="in" ${t?.env === IN ? 'selected' : ''}>Money in, ready to assign</option>`)}</select></label><div id="sp" data-not="move"></div>
    <div class="two"><label class="field"><span id="al">Account</span><select name="acct">${s.accounts.map((a) => h`<option value="${a.id}" ${a.id === t?.acct ? 'selected' : ''}>${a.name}</option>`)}</select></label><label class="field" data-only="move"><span>To</span><select name="to">${s.accounts.map((a, i) => h`<option value="${a.id}" ${(t?.to ? a.id === t.to : i === 1) ? 'selected' : ''}>${a.name}</option>`)}</select></label><label class="field"><span>Date</span><input type="date" name="date" required value="${t?.date || todayKey()}"></label>${t ? '' : h`<label class="field" data-not="move"><span>Repeats</span><select name="every"><option value="">Never</option><option value="week">Every week</option><option value="fortnight">Every two weeks</option><option value="month">Every month</option><option value="year">Every year</option></select></label>`}</div>
    <label class="field"><span>Note</span><input name="note" value="${t?.note || ''}" autocomplete="off"></label></form>`, foot: h`${t ? h`<button class="btn quiet push" data-del>Delete</button>` : ''}<button class="btn primary" form="pf">Save</button>` });
  const f = $('#pf', sh.el);
  // A split keeps each amount as typed. The last box follows what's left until you change it yourself.
  let parts = t?.parts?.map((p) => ({ env: p.env || '', text: val(Math.abs(p.amount)), own: true })) || null;
  const total = () => parseMoney(f.amount.value, D()) || 0; const typed = (p) => parseMoney(p.text, D()) || 0;
  const leftover = () => total() - parts.reduce((n, p) => n + typed(p), 0);
  const follow = () => { const last = parts?.at(-1); if (last && !last.own) { const n = total() - parts.slice(0, -1).reduce((a, p) => a + typed(p), 0); last.text = n > 0 ? plainAmount(n, D()) : ''; const i = $(`[data-pn="${parts.length - 1}"]`, f); if (i) i.value = last.text; } const l = parts && leftover(); if (parts) $('#sl', f).textContent = !total() ? 'Enter the whole amount above.' : l > 0 ? `${M(l)} still to split` : l < 0 ? `${M(-l)} too much` : 'Adds up.'; };
  const drawParts = () => { f.env.closest('label').hidden = !!parts || kind === 'move'; render($('#sp', f), !parts ? h`<button class="btn small quiet" type="button" data-split="on">Split between envelopes</button>` : h`<div class="split">${parts.map((p, i) => h`<div><select data-pe="${i}" aria-label="Envelope ${i + 1}">${envOptions(p.env, h`<option value="">Decide later</option>`)}</select><input data-pn="${i}" value="${p.text}" inputmode="decimal" autocomplete="off" aria-label="Amount ${i + 1}" placeholder="${plainAmount(0, D())}"><button class="icon-btn" type="button" data-split="${i}" aria-label="Remove part ${i + 1}">${icon('close')}</button></div>`)}<div><button class="btn small" type="button" data-split="add">${icon('plus')}Another</button><span class="muted" id="sl" aria-live="polite"></span></div></div>`); if (parts) follow(); };
  f.addEventListener('click', (e) => { const x = e.target.closest('[data-split]')?.dataset.split; if (!x) return; if (x === 'on') parts = [{ env: f.env.value === IN ? '' : f.env.value, text: '', own: true }, { env: '', text: '', own: false }]; else if (x === 'add') { parts.forEach((p) => { p.own = true; }); parts.push({ env: '', text: '', own: false }); } else { parts.splice(+x, 1); if (parts.length < 2) { f.env.value = parts[0]?.env || ''; parts = null; } } drawParts(); if (x === 'on') $('[data-pn="0"]', f).focus(); });
  f.addEventListener('input', (e) => { const i = e.target.dataset.pn; if (i !== undefined) { parts[i].text = e.target.value; parts[i].own = true; } if (e.target.dataset.pe !== undefined) parts[e.target.dataset.pe].env = e.target.value; if (parts) follow(); });
  const sync = () => { $$('[data-not]', f).forEach((x) => { x.hidden = kind === x.dataset.not; }); $$('[data-only]', f).forEach((x) => { x.hidden = kind !== x.dataset.only; }); $('#al', f).textContent = kind === 'move' ? 'From' : 'Account'; drawParts(); };
  sync(); f.amount.focus();
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-seg]'); if (!b) return; e.preventDefault(); kind = b.dataset.value; $$('[data-seg]', f).forEach((x) => x.setAttribute('aria-pressed', x === b)); if (!touched) f.env.value = kind === 'got' ? IN : guessEnvelope(s, f.payee.value) || ''; sync(); });
  f.env.addEventListener('change', () => { touched = true; });
  f.payee.addEventListener('input', () => { if (!touched && kind === 'spent') f.env.value = guessEnvelope(s, f.payee.value) || ''; });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = parseMoney(f.amount.value, D());
    if (!n || n < 0) { f.amount.setCustomValidity('Enter an amount above zero'); f.amount.reportValidity(); f.amount.addEventListener('input', () => f.amount.setCustomValidity(''), { once: true }); return; }
    if (kind === 'move' && f.acct.value === f.to.value) { toast('Pick two different accounts'); return; }
    const x = { date: f.date.value, payee: kind === 'move' ? 'Transfer' : f.payee.value.trim(), env: kind === 'move' ? null : f.env.value || null, amount: kind === 'got' ? n : -n, acct: f.acct.value, note: f.note.value.trim() };
    if (kind === 'move') x.to = f.to.value;
    else if (parts) { if (leftover() || parts.some((p) => typed(p) <= 0)) { toast(leftover() ? `The parts need to add up to ${M(n)}` : 'Each part needs an amount above zero'); return; } x.env = null; x.parts = parts.map((p) => ({ env: p.env || null, amount: (kind === 'got' ? 1 : -1) * typed(p) })); }
    const every = kind !== 'move' && f.every?.value;
    store.update((st) => {
      if (t) { const old = st.txns.find((y) => y.id === t.id); if (!old) return; delete old.to; delete old.parts; Object.assign(old, x); }
      else if (every) { const { date, ...rest } = x; st.repeats.push({ id: uid(), ...rest, every, start: date, n: 0 }); postRepeats(st, todayKey()); }
      else st.txns.push({ id: uid(), ...x });
    });
    sh.close(); route();
    const r = x.env && x.env !== IN && overview(S(), monthOf(x.date)).rows.find((y) => y.env.id === x.env);
    undoToast(r ? `${r.env.name}: ${M(r.available)} left` : 'Payment saved');
  });
  $('[data-del]', sh.el)?.addEventListener('click', () => { store.update((st) => { st.txns = st.txns.filter((y) => y.id !== t.id); }); sh.close(); route(); undoToast('Payment deleted'); });
}
function goalFields(g) {
  return h`<div class="two"><label class="field"><span>Goal</span><select name="gt"><option value="">None</option><option value="month" ${g?.type === 'month' ? 'selected' : ''}>This much every month</option><option value="by" ${g?.type === 'by' ? 'selected' : ''}>This much by a date</option></select></label><label class="field" data-g="month by"><span>Amount</span><input name="ga" inputmode="decimal" autocomplete="off" value="${g ? val(g.amount) : ''}"></label><label class="field" data-g="by"><span>By</span><select name="gb">${Array.from({ length: 36 }, (_, i) => addMonths(monthOf(todayKey()), i)).map((m) => h`<option value="${m}" ${m === g?.by ? 'selected' : ''}>${monthName(m)}</option>`)}</select></label></div>`;
}
function editEnvelope(e, group) {
  const s = S();
  const sh = sheet({ title: e ? `Edit ${e.name}` : 'New envelope', body: h`<form id="ef"><label class="field"><span>Name</span><input name="name" required maxlength="40" autocomplete="off" value="${e?.name || ''}"></label><label class="field"><span>Group</span><input name="group" list="gl" required autocomplete="off" value="${e?.group || group}"><datalist id="gl">${s.groups.map((g) => h`<option value="${g}"></option>`)}</datalist></label>${goalFields(e?.goal)}</form>`, foot: h`${e ? h`<button class="btn quiet push" data-del>Delete</button>` : ''}<button class="btn primary" form="ef">Save</button>` });
  const f = $('#ef', sh.el);
  const sync = () => $$('[data-g]', f).forEach((x) => { x.hidden = !f.gt.value || !x.dataset.g.includes(f.gt.value); });
  sync(); f.gt.addEventListener('change', sync); f.name.focus();
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const amount = parseMoney(f.ga.value, D());
    const goal = f.gt.value && amount > 0 ? { type: f.gt.value, amount, ...(f.gt.value === 'by' ? { by: f.gb.value } : {}) } : null;
    const x = { name: f.elements.name.value.trim(), group: f.group.value.trim(), goal };
    if (!x.name || !x.group) return;
    store.update((st) => { if (e) Object.assign(st.envelopes.find((y) => y.id === e.id), x); else st.envelopes.push({ id: uid(), ...x }); if (!st.groups.includes(x.group)) st.groups.push(x.group); st.groups = st.groups.filter((g) => st.envelopes.some((y) => y.group === g) || ['Bills', 'Every day', 'Putting by'].includes(g)); });
    sh.close(); route();
  });
  $('[data-del]', sh.el)?.addEventListener('click', () => { store.update((st) => { st.envelopes = st.envelopes.filter((y) => y.id !== e.id); [...st.txns, ...st.repeats].forEach((t) => { if (t.env === e.id) t.env = null; t.parts?.forEach((p) => { if (p.env === e.id) p.env = null; }); }); Object.values(st.assigned).forEach((m) => delete m[e.id]); }); sh.close(); route(); undoToast(`${e.name} deleted. Its money is ready to assign again.`); });
}
function envelope(id) {
  const s = S(); const o = overview(s, month); const r = o.rows.find((x) => x.env.id === id); const e = r.env;
  const list = s.txns.flatMap(lines).filter((t) => t.env === id && monthOf(t.date) === month).sort((a, b) => (a.date < b.date ? 1 : -1));
  const over = r.available < 0;
  const others = (sel) => h`<option value="ready">Ready to assign (${M(o.ready)})</option>${o.rows.filter((x) => x.env.id !== id).map((x) => h`<option value="${x.env.id}" ${x.env.id === sel ? 'selected' : ''}>${x.env.name} (${M(x.available)})</option>`)}`;
  const sh = sheet({ title: e.name, body: h`<div class="facts"><div><b>${M(r.carry)}</b>carried over</div><div><b>${M(r.assigned)}</b>assigned</div><div><b>${M(r.spent)}</b>spent</div><div><b>${M(r.available)}</b>left</div></div>
    <form id="mf" class="sub"><h3>Move money</h3><div class="two"><label class="field"><span>Direction</span><select name="dir"><option value="in">Into ${e.name}</option><option value="out" ${!over && !r.need ? 'selected' : ''}>Out of ${e.name}</option></select></label><label class="field"><span>Amount</span><input name="n" inputmode="decimal" autocomplete="off" value="${over ? val(-r.available) : r.need ? val(r.need) : ''}"></label></div><label class="field"><span id="ml">${!over && !r.need ? 'To' : 'From'}</span><select name="o">${others(o.ready > 0 ? '' : [...o.rows].sort((a, b) => b.available - a.available)[0]?.env.id)}</select></label><div><button class="btn">Move</button></div></form>
    <div class="sub"><h3>${monthName(month)}</h3>${list.length ? h`<div class="ledger" style="margin:0 -18px">${list.map((t) => h`<button data-t="${t.id}"><b>${t.payee || 'No name'}</b><small>${prettyDate(t.date)}</small><span class="amt">${M(t.amount)}</span></button>`)}</div>` : h`<p class="muted">Nothing spent from this envelope.</p>`}</div>`,
  foot: h`<button class="btn quiet" data-m="-1">Move left</button><button class="btn quiet push" data-m="1">Move right</button><button class="btn" data-edit>Edit envelope</button>` });
  const f = $('#mf', sh.el);
  f.dir.addEventListener('change', () => { $('#ml', f).textContent = f.dir.value === 'in' ? 'From' : 'To'; });
  f.addEventListener('submit', (ev) => { ev.preventDefault(); const n = parseMoney(f.n.value, D()); if (!n || n < 0) { f.n.focus(); return; } store.update((st) => (f.dir.value === 'in' ? move(st, month, f.o.value, id, n) : move(st, month, id, f.o.value, n))); sh.close(); route(); undoToast(`${M(n)} moved`); });
  sh.el.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-t]'); const m = ev.target.closest('[data-m]');
    if (t) { sh.close(); payment(S().txns.find((x) => x.id === t.dataset.t)); }
    if (ev.target.closest('[data-edit]')) { sh.close(); editEnvelope(e); }
    if (m) store.update((st) => { const mates = st.envelopes.filter((x) => x.group === e.group); const i = mates.findIndex((x) => x.id === id); const other = mates[i + Number(m.dataset.m)]; if (!other) return; const a = st.envelopes.findIndex((x) => x.id === id); const b = st.envelopes.findIndex((x) => x.id === other.id); [st.envelopes[a], st.envelopes[b]] = [st.envelopes[b], st.envelopes[a]]; }), route();
  });
}
async function importCsv() {
  const [file] = await pickFiles('.csv,.tsv,.txt,text/csv');
  if (!file) return;
  const rows = parseCSV(await file.text()); const s = S();
  // Some banks put a few lines of account details above the headings.
  const at = rows.findIndex((r) => { const c = guessColumns(r); return c.date >= 0 && (c.amount >= 0 || c.out >= 0 || c.in >= 0); });
  const head = rows[Math.max(0, at)] || []; const body = rows.slice(Math.max(0, at) + 1);
  if (!body.length || head.length < 2) { toast("Couldn't find any payments in that file"); return; }
  const g = guessColumns(head); const cols = { ...g };
  const pick = (name, label, opt) => h`<label class="field"><span>${label}</span><select name="${name}">${opt ? h`<option value="-1">Not in this file</option>` : ''}${head.map((c, i) => h`<option value="${i}" ${i === g[name] ? 'selected' : ''}>${c || `Column ${i + 1}`}</option>`)}</select></label>`;
  const sh = sheet({ title: 'Import a statement', className: 'wide', body: h`<form id="if"><div class="two">${pick('date', 'Date')}${pick('payee', 'Who')}${pick('amount', 'Amount', true)}${pick('out', 'Money out', true)}${pick('in', 'Money in', true)}<label class="field"><span>Dates are written</span><select name="order"><option value="dmy">Day first (31/12)</option><option value="mdy" ${/US/.test(navigator.language) ? 'selected' : ''}>Month first (12/31)</option></select></label><label class="field"><span>Into account</span><select name="acct">${s.accounts.map((a) => h`<option value="${a.id}">${a.name}</option>`)}</select></label></div></form><div class="prev" id="pv"></div>`, foot: h`<button class="btn primary" form="if" id="ib">Import</button>` });
  const f = $('#if', sh.el); let res;
  const draw = () => {
    for (const k of ['date', 'payee', 'amount', 'out', 'in']) cols[k] = Number(f.elements[k].value);
    res = readRows(body, cols, { order: f.order.value, digits: D(), existing: s.txns.filter((t) => t.acct === f.acct.value) });
    $('#ib', sh.el).disabled = !res.good.length; $('#ib', sh.el).textContent = `Import ${res.good.length} ${res.good.length === 1 ? 'payment' : 'payments'}`;
    render($('#pv', sh.el), h`<p>${res.dupes ? `${res.dupes} already here, so they'll be skipped. ` : ''}${res.bad ? `${res.bad} ${res.bad === 1 ? 'row' : 'rows'} without a readable date and amount.` : ''}</p>${res.good.length ? h`<table><tr><th>Date</th><th>Who</th><th>Amount</th><th>Envelope</th></tr>${res.good.slice(0, 6).map((t) => h`<tr><td>${fmtDate(t.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${t.payee}</td><td class="num">${M(t.amount)}</td><td>${envName(guessEnvelope(s, t.payee)) || 'Decide later'}</td></tr>`)}</table>` : ''}`);
  };
  draw(); f.addEventListener('change', draw);
  f.addEventListener('submit', (e) => { e.preventDefault(); const account = f.acct.value; store.update((st) => { st.txns.push(...res.good.map((t) => ({ id: uid(), ...t, env: guessEnvelope(s, t.payee) ?? null, acct: account, note: '' }))); }); sh.close(); route(); undoToast(`${res.good.length} imported`); });
}
function exportCsv() {
  const s = S(); const n = (id) => s.accounts.find((a) => a.id === id)?.name;
  download(`tuppence-payments-${todayKey()}.csv`, toCSV([['Date', 'Payee', 'Envelope', 'Amount', 'Account', 'Transfer to', 'Note'], ...[...s.txns].sort((a, b) => (a.date < b.date ? -1 : 1)).flatMap(lines).map((t) => [t.date, t.payee, envName(t.env) || '', { num: plainAmount(t.amount, D()) }, n(t.acct), t.to ? n(t.to) : '', t.note])]), 'text/csv');
}
function fresh() {
  const sh = sheet({ title: 'Your own budget', body: h`<form id="ff"><p>The example goes, and you start with a set of empty envelopes to rename or delete.</p><div class="two"><label class="field"><span>Currency</span><select name="cur">${[...new Set(['INR', localCurrency(), ...CURRENCIES])].map((c) => h`<option value="${c}">${c}, ${new Intl.DisplayNames(undefined, { type: 'currency' }).of(c)}</option>`)}</select></label><label class="field"><span>Money in your account now</span><input name="n" inputmode="decimal" autocomplete="off" placeholder="0.00"></label></div></form>`, foot: h`<button class="btn primary" form="ff">Start</button>` });
  const f = $('#ff', sh.el); f.n.focus();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const st = emptyState(); st.currency = f.cur.value; st.settings = S().settings;
    st.envelopes = [['Rent', 'Bills'], ['Electricity and gas', 'Bills'], ['Phone and internet', 'Bills'], ['Groceries', 'Every day'], ['Getting around', 'Every day'], ['Eating out', 'Every day'], ['Rainy day', 'Putting by'], ['Holiday', 'Putting by']].map(([name, group]) => ({ id: uid(), name, group, goal: null }));
    const n = parseMoney(f.n.value, digits(st.currency));
    if (n) st.txns.push({ id: uid(), date: todayKey(), payee: 'Starting balance', env: IN, amount: n, acct: 'main', note: '' });
    store.replace(st); month = monthOf(todayKey()); sh.close(); go(''); undoToast('Your budget is ready');
  });
}
function settings() {
  const s = S();
  const sh = sheet({ title: 'Settings', body: h`<div class="settings">${tourRow}<div class="setting"><b>Theme</b>${segmented('theme', s.settings.theme, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}</div>
    <div class="setting"><div><b>Backup</b><p>Your budget lives only in this browser. Keep a copy somewhere safe.</p></div><div class="row"><button class="btn small" data-x="b">Back up</button><button class="btn small" data-x="r">Restore</button></div></div>
    <div class="setting"><div><b>Payments as a spreadsheet</b><p>A CSV file that any spreadsheet can open.</p></div><button class="btn small" data-x="csv">Export</button></div><div class="setting"><div><b>Start again</b><p>Clear everything and set up a new budget.</p></div><button class="btn small" data-x="f">Start again</button></div></div>` });
  sh.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-seg]'); const x = e.target.closest('[data-x]')?.dataset.x;
    if (b) { store.update((st) => { st.settings.theme = b.dataset.value; }); $$('[data-seg]', sh.el).forEach((y) => y.setAttribute('aria-pressed', y === b)); applyTheme(b.dataset.value); }
    if (x === 'b') download(`tuppence-backup-${todayKey()}.json`, JSON.stringify(S()));
    if (x === 'csv') exportCsv();
    if (x === 'f') { sh.close(); fresh(); }
    if (x === 'r') { const [file] = await pickFiles('.json,application/json'); if (!file) return; try { const d = JSON.parse(await file.text()); if (![d.txns, d.envelopes, d.accounts].every(Array.isArray) || !d.assigned) throw new Error(); store.replace({ ...emptyState(), ...d }); sh.close(); route(); undoToast('Backup restored'); } catch { toast("That file isn't a Tuppence backup"); } }
  });
}

/* ---------- Events ---------- */
app.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (d.month) { month = addMonths(month, Number(d.month)); route(); $(`[data-month="${d.month}"]`)?.focus(); }
  if (d.env) envelope(d.env);
  if (d.new) editEnvelope(null, d.new);
  if (d.worth) worthSheet(d.worth);
  if (d.txn) payment(S().txns.find((x) => x.id === d.txn));
  if (d.rep) { const r = S().repeats.find((x) => x.id === d.rep); if (await confirmSheet({ title: `Stop repeating ${r.payee || 'this payment'}?`, text: 'Payments already recorded stay where they are.', action: 'Stop repeating' })) { store.update((s) => { s.repeats = s.repeats.filter((x) => x.id !== d.rep); }); route(); undoToast('Stopped'); } }
  if (d.acct) menu(t, [{ label: 'Rename', icon: 'edit', run: async () => { const v = await promptSheet({ title: 'Rename account', label: 'Name', value: S().accounts.find((a) => a.id === d.acct).name }); if (v?.trim()) { store.update((s) => { s.accounts.find((a) => a.id === d.acct).name = v.trim(); }); route(); } } },
    { label: 'Correct the balance', icon: 'check', run: async () => { const v = await promptSheet({ title: 'What does your bank say?', label: 'Balance now', value: val(balance(S(), d.acct)) }); const n = v === null || v === undefined ? null : parseMoney(v, D()); if (n === null) return; const diff = n - balance(S(), d.acct); if (!diff) { toast('It already matches'); return; } store.update((s) => { s.txns.push({ id: uid(), date: todayKey(), payee: 'Balance correction', env: IN, amount: diff, acct: d.acct, note: '' }); }); route(); undoToast(`Corrected by ${M(diff)}`); } },
    ...(S().accounts.length > 1 && !S().txns.some((x) => x.acct === d.acct || x.to === d.acct) ? [{ label: 'Delete', icon: 'trash', danger: true, run: () => { store.update((s) => { s.accounts = s.accounts.filter((a) => a.id !== d.acct); s.repeats = s.repeats.filter((r) => r.acct !== d.acct); }); route(); undoToast('Account deleted'); } }] : [])]);
  const act = { add: () => payment(), worth: () => worthSheet(), settings, fresh, import: importCsv, more: () => { shown += 80; drawList(); }, sort: () => { only = 'none'; q = ''; acct = ''; go('money'); },
    fill: () => { let n; store.update((s) => { n = fillGoals(s, month); }); route(); undoToast(`${M(n)} put in envelopes`); },
    copy: () => { store.update((s) => { s.assigned[month] = { ...s.assigned[addMonths(month, -1)] }; }); route(); undoToast('Copied from last month'); },
    account: async () => { const v = await promptSheet({ title: 'New account', label: 'Name', placeholder: 'Savings', action: 'Add' }); if (v?.trim()) { store.update((s) => { s.accounts.push({ id: uid(), name: v.trim() }); }); route(); } } }[d.do];
  act?.();
});
app.addEventListener('change', (e) => {
  const id = e.target.dataset.assign;
  if (id) {
    const now = S().assigned[month]?.[id] || 0; const n = applyEntry(e.target.value, now, D());
    if (n === null) { e.target.value = val(now); toast('Type an amount, or +20 to add 20'); return; }
    if (n !== now) store.update((s) => assign(s, month, id, n));
    // Redraw after focus has moved on, so tabbing from box to box keeps its place.
    setTimeout(() => { const f = document.activeElement?.dataset?.assign; budget(); if (f) { const i = $(`[data-assign="${f}"]`); i.focus(); i.select(); } });
  }
  if (e.target.id === 'fe') { only = e.target.value; shown = 80; drawList(); }
  if (e.target.id === 'fa') { acct = e.target.value; shown = 80; drawList(); }
});
app.addEventListener('focusin', (e) => { if (e.target.dataset.assign) e.target.select(); });
app.addEventListener('input', (e) => { if (e.target.id === 'q') { q = e.target.value; shown = 80; drawList(); } });
document.addEventListener('keydown', (e) => {
  if (e.target.dataset?.assign && e.key === 'Enter') { const all = $$('[data-assign]'); (all[all.indexOf(e.target) + 1] || $('.brand')).focus(); return; }
  if (isTyping(e) || $('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); if (e.shiftKey ? store.redo() : store.undo()) route(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n') { e.preventDefault(); payment(); }
  if (e.key === '/' && $('#q')) { e.preventDefault(); $('#q').focus(); }
  if (e.key === '[' || e.key === ']') { month = addMonths(month, e.key === '[' ? -1 : 1); route(); }
});
function route() {
  applyTheme(S().settings.theme);
  const v = location.hash.split('/')[1] || '';
  if (v === 'add') { history.replaceState(null, '', '#/'); budget(); payment(); return; }
  ({ money: payments, trends }[v] || budget)();
}
const catchUp = () => { if (!S().repeats.some((r) => nextDate(r) <= todayKey())) return; let n; store.update((s) => { n = postRepeats(s, todayKey()); }); if (!$('dialog[open]')) route(); toast(`${n} repeating ${n === 1 ? 'payment' : 'payments'} added`); };
addEventListener('popstate', () => { scrollTo(0, 0); route(); });
addEventListener('store:save-error', () => toast("This browser is out of space, so changes aren't being saved. Back up from Settings."));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(S().settings.theme));
document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
route();
catchUp();
setupTour(TOUR);
registerServiceWorker();
