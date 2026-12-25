<div align="center">

<img src="icons/icon.svg" width="88" alt="Tuppence icon">

# Tuppence

**Give every pound a job. An envelope budget that stays on your device.**

Free, works offline, installs to your home screen, and needs no account.

[**Open Tuppence →**](https://avishjain1.github.io/budget/)

<img src="docs/screenshots/budget.png" width="760" alt="The month as a banknote, with envelopes below">

</div>

## Why

Most money apps tell you where it went. An envelope budget decides where it's going: when money arrives you split it between envelopes, and each one shows what's left. Tuppence does that without a subscription, a bank login or an account.

## Features

- **Envelopes you can read at a glance.** The banknote sinks as the money goes. Every envelope gets its own engraved pattern, drawn from its name.
- **A quick way to assign.** Type an amount under any envelope, or `+20` and `-15` to adjust it. Enter moves to the next one.
- **Goals.** So much every month, or a total by a date with the monthly share worked out. "Fill to goals" tops everything up in one go.
- **Overspending handled.** Move money between envelopes, or let it carry into next month.
- **Payments that fill themselves in.** Type a payee and Tuppence picks last time's envelope. Rent, wages and bills can repeat on their own.
- **Split payments.** One supermarket trip can go to groceries and presents. The last part fills itself in, and the parts have to add up.
- **Bank statements.** Import a CSV from any bank. It works out the columns, date order and number style, lets you change any it got wrong, and skips payments you already have.
- **Several accounts,** with transfers that don't count as spending.
- **Trends.** Each envelope beside your usual month, spending by month, and your net worth over time. Add things outside the budget, such as a house, investments or a loan.
- **Yours.** Undo on every change, backup and restore, CSV export, rupees by default with lakh grouping and fifteen other currencies, light and dark, offline.

New here? A guided tour starts the first time you open it, and lives in Settings after that.

## Screenshots

<img src="docs/screenshots/split.png" width="49%" alt="Splitting one payment between envelopes">
<img src="docs/screenshots/payments.png" width="49%" alt="Payments and accounts">
<img src="docs/screenshots/trends.png" width="49%" alt="This month against your usual one">
<img src="docs/screenshots/worth.png" width="49%" alt="Net worth, with things owned and owed">
<img src="docs/screenshots/dark.png" width="49%" alt="Dark theme">
<img src="docs/screenshots/phone.png" width="24%" alt="Envelopes on a phone">
<img src="docs/screenshots/phone-trends.png" width="24%" alt="Trends on a phone">

## Shortcuts

`N` new payment, `[` and `]` change month, `/` search payments, `Ctrl`/`Cmd` + `Z` undo.

## How it's built

- `js/budget.js` holds the envelope sums as pure functions. Money is always a whole number of pence or cents. One test checks the rule that matters: ready to assign, plus every envelope, plus unsorted payments, equals what's in your accounts, to the penny.
- `js/money.js` reads amounts however they're written: `1,234.56`, `1.234,56`, `(12.00)`, `£5`.
- `js/csv.js` reads statements and writes exports. Text that a spreadsheet would run as a formula is made safe on the way out.
- `js/guilloche.js` draws the banknote patterns as SVG from sines and cosines.

## Limits

- There's no bank connection, on purpose. You type payments in or import a file.
- One currency per budget.
- The budget lives in this browser's storage and isn't encrypted or synced. Use Back up in Settings.

## Run it locally

```bash
git clone https://github.com/AvishJain1/budget.git
cd budget
npm start   # serves http://localhost:8080 (needs Python 3)
npm test    # runs the logic tests (Node 20+)
```

There is nothing to install or build. If you change a file, bump `VERSION` in `sw.js` so installed copies update.

Fonts are bundled under the SIL Open Font License; the licence texts are in `fonts/`.
