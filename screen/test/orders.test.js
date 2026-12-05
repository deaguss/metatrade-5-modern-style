import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderRows } from '../web/js/orders.js';

// What the orders panel lists: every open position and pending order of the account, whatever the
// chart shows, with what its x does.
const trades = { list: [
  { ticket: 21, symbol: 'XAUUSD', kind: 'order', type: 'BUY LIMIT', side: 1, lots: 0.1, open: 2600, sl: 2590, tp: 2620, profit: 0, digits: 2 },
  { ticket: 11, symbol: 'XAUUSD', kind: 'position', type: 'BUY', side: 1, lots: 0.2, open: 2650.5, sl: 2645.5, tp: 0, profit: 12.4, slMoney: -100, digits: 2 },
  { ticket: 12, symbol: 'EURUSD', kind: 'position', type: 'SELL', side: -1, lots: 0.5, open: 1.09, sl: 0, tp: 0, profit: -20, digits: 5 },
] };
const quotes = { XAUUSD: { bid: 2651.12, ask: 2651.27 }, EURUSD: { bid: 1.0902, ask: 1.0904 } };
const cash = (v) => (v < 0 ? '-$' : '+$') + Math.abs(v).toFixed(2);
const opts = (hide) => ({ hide, cash, quote: (s) => quotes[s] });

test('positions first, then pending orders, each by symbol', () => {
  assert.deepEqual(orderRows(trades, opts(false)).map((r) => r.ticket), [12, 11, 21]);
});

test('a position: its side and lots, entry, result in money, and its x closes it', () => {
  const r = orderRows(trades, opts(false)).find((x) => x.ticket === 11);
  assert.equal(r.side, 'BUY 0.2');
  assert.equal(r.at, '2650.50');
  assert.equal(r.result, '+$12.40');
  assert.equal(r.up, true);
  assert.equal(r.action, 'close');
});

test('a pending order: its type, its price, no result, and its x removes it', () => {
  const r = orderRows(trades, opts(false)).find((x) => x.ticket === 21);
  assert.equal(r.side, 'BUY LIMIT 0.1');
  assert.equal(r.at, '2600.00');
  assert.equal(r.result, 'pending');
  assert.equal(r.action, 'remove');
});

test('with the money hidden, a result is pips (from the price it would close at) and R', () => {
  const rows = orderRows(trades, opts(true));
  assert.equal(rows.find((x) => x.ticket === 11).result, '+6.2 pips · +0.12R', 'a buy closes at the bid');
  assert.equal(rows.find((x) => x.ticket === 12).result, '-4 pips', 'a sell closes at the ask; no stop, no R');
});

test('no account linked yet: nothing listed', () => {
  assert.deepEqual(orderRows(null, opts(false)), []);
  assert.deepEqual(orderRows({}, opts(false)), []);
});
