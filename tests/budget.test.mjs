import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, emptyState, sample, overview, assign, move, fillGoals, balance, nth, postRepeats, addMonths, monthsBetween, need, guessEnvelope, spending, lines, netWorth, valueAt, setValue } from '../js/budget.js';
import { parseMoney, applyEntry, plainAmount, money, digits } from '../js/money.js';
import { parseCSV, parseDate, guessColumns, readRows, toCSV } from '../js/csv.js';
import { rosette } from '../js/guilloche.js';

const base = () => ({ ...emptyState(), envelopes: [{ id: 'a', name: 'Food', group: 'Every day', goal: null }, { id: 'b', name: 'Rent', group: 'Bills', goal: null }], txns: [], assigned: {} });
const tx = (date, env, amount, x = {}) => ({ id: Math.random().toString(36), date, payee: 'P', env, amount, acct: 'main', ...x });
const row = (o, id) => o.rows.find((r) => r.env.id === id);

test('reads money however it is written', () => {
  for (const [t, n] of [['12', 1200], ['12.5', 1250], ['£1,234.56', 123456], ['1.234,56 €', 123456], ['1,234', 123400], ['1.234.567', 123456700], ['(9.99)', -999], ['-3', -300], ['3-', -300], ['−4.10', -410], ['0,75', 75], ['.5', 50], ['', null], ['abc', null], ['1-2', null]]) assert.equal(parseMoney(t), n, t);
  assert.equal(parseMoney('1,234', 0), 1234);
  assert.equal(parseMoney('1.005'), 100500);
  assert.equal(plainAmount(-5, 2), '-0.05'); assert.equal(plainAmount(1234, 0), '1234');
  assert.equal(digits('JPY'), 0); assert.match(money(123456, 'GBP'), /1,234\.56/);
});
test('the assign box adds and takes away', () => {
  assert.equal(applyEntry('+20', 500), 2500); assert.equal(applyEntry('-1', 500), 400); assert.equal(applyEntry('7', 500), 700); assert.equal(applyEntry('', 500), 0); assert.equal(applyEntry('x', 500), null);
});
test('money rolls over from month to month', () => {
  const s = base();
  s.txns = [tx('2026-01-01', IN, 100000), tx('2026-01-10', 'a', -3000), tx('2026-02-10', 'a', -9000)];
  assign(s, '2026-01', 'a', 10000); assign(s, '2026-02', 'a', 1000);
  const jan = overview(s, '2026-01'); const feb = overview(s, '2026-02');
  assert.equal(row(jan, 'a').available, 7000); assert.equal(jan.ready, 89000);
  assert.deepEqual([row(feb, 'a').carry, row(feb, 'a').available], [7000, -1000]);
  assert.equal(overview(s, '2026-03').rows[0].available, -1000);
});
test('every penny is accounted for', () => {
  const s = sample('2026-06-20');
  s.txns.push(tx('2026-06-19', null, -777));
  const o = overview(s, '2026-06');
  const held = o.rows.reduce((n, r) => n + r.available, 0);
  assert.equal(o.ready + held + o.unsorted.reduce((n, t) => n + t.amount, 0), balance(s));
  assert.ok(o.ready > 0 && o.needed > 0, 'the example has something to do');
  assert.ok(o.rows.every((r) => Number.isInteger(r.available)));
});
test('a transfer changes accounts but not the budget', () => {
  const s = base(); s.accounts.push({ id: 'save', name: 'Savings' });
  s.txns = [tx('2026-01-01', IN, 5000)]; const before = overview(s, '2026-01').ready;
  s.txns.push(tx('2026-01-02', null, -2000, { to: 'save' }));
  assert.deepEqual([balance(s, 'main'), balance(s, 'save'), balance(s)], [3000, 2000, 5000]);
  const o = overview(s, '2026-01'); assert.equal(o.ready, before); assert.equal(o.unsorted.length, 0); assert.equal(o.spent, 0);
});
test('moving money never makes or loses any', () => {
  const s = base(); s.txns = [tx('2026-01-01', IN, 5000)];
  move(s, '2026-01', 'ready', 'a', 3000); move(s, '2026-01', 'a', 'b', 1000);
  let o = overview(s, '2026-01'); assert.deepEqual([o.ready, row(o, 'a').available, row(o, 'b').available], [2000, 2000, 1000]);
  move(s, '2026-01', 'b', 'ready', 1000); o = overview(s, '2026-01'); assert.equal(o.ready, 3000); assert.deepEqual(s.assigned['2026-01'], { a: 2000 });
});
test('goals: monthly and by a date', () => {
  assert.equal(need({ goal: { type: 'month', amount: 5000 } }, 2000, 9999, '2026-01'), 3000);
  const by = { goal: { type: 'by', amount: 10000, by: '2026-03' } };
  assert.equal(need(by, 0, 0, '2026-01'), 3334); assert.equal(need(by, 3334, 0, '2026-01'), 0); assert.equal(need(by, 0, 6668, '2026-03'), 3332); assert.equal(need(by, 0, 9000, '2026-05'), 1000);
  const s = base(); s.envelopes[0].goal = { type: 'month', amount: 3000 }; s.envelopes[1].goal = { type: 'month', amount: 9000 };
  s.txns = [tx('2026-01-01', IN, 5000)];
  assert.equal(fillGoals(s, '2026-01'), 5000); assert.deepEqual(s.assigned['2026-01'], { a: 3000, b: 2000 }); assert.equal(fillGoals(s, '2026-01'), 0);
});
test('repeats land on the right days and catch up', () => {
  assert.deepEqual([0, 1, 2].map((n) => nth('2026-01-31', 'month', n)), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(nth('2024-02-29', 'year', 1), '2025-02-28'); assert.equal(nth('2026-03-25', 'fortnight', 1), '2026-04-08');
  const s = base(); s.repeats = [{ id: 'r', payee: 'Rent', env: 'b', amount: -100, acct: 'main', every: 'month', start: '2026-01-31', n: 0 }];
  assert.equal(postRepeats(s, '2026-03-30'), 2); assert.equal(postRepeats(s, '2026-03-30'), 0); assert.equal(s.txns[1].date, '2026-02-28');
});
test('months', () => { assert.equal(addMonths('2026-01', -1), '2025-12'); assert.equal(addMonths('2025-12', 1), '2026-01'); assert.equal(monthsBetween('2025-11', '2026-02'), 3); });
test('statements: quotes, separators, dates and columns', () => {
  assert.deepEqual(parseCSV('\uFEFFa,b\r\n"x, ""y""",2\n\n'), [['a', 'b'], ['x, "y"', '2']]);
  assert.deepEqual(parseCSV('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']]);
  for (const [t, o, d] of [['2026-03-04', 'dmy', '2026-03-04'], ['03/04/2026', 'dmy', '2026-04-03'], ['03/04/2026', 'mdy', '2026-03-04'], ['25/12/26', 'mdy', '2026-12-25'], ['4 Mar 2026', 'dmy', '2026-03-04'], ['Mar 4, 2026', 'dmy', '2026-03-04'], ['31/02/2026', 'dmy', null], ['soon', 'dmy', null]]) assert.equal(parseDate(t, o), d, t);
  const c = guessColumns(['Date', 'Description', 'Paid out', 'Paid in', 'Balance']); assert.deepEqual(c, { date: 0, payee: 1, amount: -1, out: 2, in: 3 });
  const rows = [['01/02/2026', 'Shop', '4.50', '', '9'], ['02/02/2026', 'Pay', '', '100', '109'], ['', 'Total', '', '', '']];
  const r = readRows(rows, c, { order: 'dmy' });
  assert.deepEqual(r.good.map((t) => t.amount), [-450, 10000]); assert.equal(r.bad, 1);
  assert.deepEqual(readRows(rows, c, { order: 'dmy', existing: r.good }).dupes, 2);
});
test('exported text can never run as a formula', () => {
  assert.equal(toCSV([['=1+1', 'a,b', { num: '-5.00' }]]), `'=1+1,"a,b",-5.00`);
});
test('payees remember their envelope; trends compare with usual', () => {
  const s = sample('2026-06-20'); assert.equal(guessEnvelope(s, 'pho lane'), 'out'); assert.equal(guessEnvelope(s, 'nobody'), undefined);
  const list = spending(s, '2026-06'); assert.equal(list[0].env.id, 'rent'); assert.equal(list[0].usual, 92500);
});
test('a name always draws the same rosette, and different names differ', () => {
  assert.equal(rosette('Rent'), rosette('Rent')); assert.notEqual(rosette('Rent'), rosette('Food')); assert.ok(!rosette('Food').includes('NaN'));
});

test('a split payment counts once in the account and in each envelope', () => {
  const s = base(); s.txns = [tx('2026-01-01', IN, 100000), tx('2026-01-05', null, -5000, { parts: [{ env: 'a', amount: -3500 }, { env: 'b', amount: -1500 }] })]; const o = overview(s, '2026-01'); assert.equal(row(o, 'a').spent, 3500); assert.equal(row(o, 'b').spent, 1500); assert.equal(o.spent, 5000); assert.equal(balance(s), 95000); assert.equal(o.unsorted.length, 0);
  s.txns[1].parts[1].env = null; const p = overview(s, '2026-01'); assert.equal(p.unsorted.length, 1); assert.equal(p.unsorted[0].amount, -1500); assert.equal(lines(s.txns[0]).length, 1);
  s.repeats = [{ id: 'r', payee: 'x', env: null, amount: -200, acct: 'main', every: 'month', start: '2026-01-01', n: 0, parts: [{ env: 'a', amount: -200 }] }]; postRepeats(s, '2026-01-02'); assert.deepEqual(s.txns.at(-1).parts, [{ env: 'a', amount: -200 }]);
});
test('net worth adds what you own and takes off what you owe, as it was that month', () => {
  const s = base(); s.txns = [tx('2026-01-01', IN, 1000)]; const car = { kind: 'own', values: [] }; setValue(car, '2026-01-10', 500); setValue(car, '2026-03-01', 400); setValue(car, '2026-03-01', 450); s.worth = [car, { kind: 'owe', values: [{ date: '2026-02-01', amount: 2000 }] }];
  assert.deepEqual([valueAt(car, '2025-12'), valueAt(car, '2026-02'), valueAt(car, '2026-03')], [0, 500, 450]); assert.deepEqual(netWorth(s, '2026-01'), { cash: 1000, own: 500, owe: 0, total: 1500 }); assert.deepEqual(netWorth(s, '2026-03'), { cash: 1000, own: 450, owe: 2000, total: -550 });
});
test('the rupee example still adds up', () => { const s = sample('2026-06-20', 'INR'); const o = overview(s, '2026-06'); assert.equal(o.ready + o.rows.reduce((n, r) => n + r.available, 0) + o.unsorted.reduce((n, t) => n + t.amount, 0), balance(s)); assert.ok(s.txns.some((t) => t.parts)); for (const t of s.txns) if (t.parts) assert.equal(t.parts.reduce((n, p) => n + p.amount, 0), t.amount); assert.match(money(12500000, 'INR'), /₹1,25,000\.00/); });
