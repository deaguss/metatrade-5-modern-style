import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Drawings } from '../web/js/drawings.js';
import { TradeLayer } from '../web/js/tradelayer.js';
import { pressTarget } from '../web/js/pointer.js';

// A chart without a canvas: bar i at x = 10 i, price p at y = 1000 - p; times are 60 s a bar.
function ctx() {
  const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ width: 10 })), set: (o, k, v) => ((o[k] = v), true) });
  return {
    g, w: 800, h: 600, barW: 10, bg: '#000', priceSpan: 100,
    x: (t) => t / 6, y: (p) => 1000 - p, fmt: (p) => p.toFixed(2), price: 500, spec: null, symbol: 'XAUUSD', pip: 0.1,
    priceTags: [], timeTags: [], equity: 0,
    indexOf: (t) => t / 60, timeAfter: (t, n) => t + n * 60, bars: (a, b) => Math.abs(b - a) / 60, duration: () => '1h',
    toPoint: (x, y) => ({ t: Math.round(x / 10) * 60, p: 1000 - y }),
  };
}

// A long position drawn with its entry at (300, 500): its box runs from x 300 to 430, y 484 to 508,
// and it is selected (just drawn). An order's stop line at y 495 runs under it, across the chart.
function scene() {
  const c = ctx();
  const d = new Drawings();
  d.setTool('long');
  d.down(c, 300, 500);
  d.up(c, 300, 500);
  const orders = new TradeLayer({});
  orders.lines = [{ y: 495, kind: 'trade', which: 'sl', trade: { ticket: 7 } }];
  return { c, d, orders };
}

test('a long or short position drawn over an order\'s line: a press grabs the drawing', () => {
  const { c, d, orders } = scene();
  assert.equal(pressTarget(d, [orders], c, 350, 495).kind, 'drawing');
});

test('the order\'s line away from any drawing: a press grabs the line', () => {
  const { c, d, orders } = scene();
  const t = pressTarget(d, [orders], c, 600, 495);
  assert.equal(t.kind, 'line');
  assert.equal(t.layer, orders);
});

test('an order\'s label or x over the drawing: a press goes to the order (they are buttons)', () => {
  const { c, d, orders } = scene();
  orders.hits = [{ x: 340, y: 488, w: 40, h: 14, trade: { ticket: 7 }, fn: () => {} }];
  const t = pressTarget(d, [orders], c, 350, 495);
  assert.equal(t.kind, 'chip');
  assert.equal(t.layer, orders);
});

test('the selected drawing\'s handle on an order\'s line: a press grabs the handle', () => {
  const { c, d, orders } = scene();
  orders.lines.push({ y: 500, kind: 'trade', which: 'open', trade: { ticket: 7 } });
  assert.equal(pressTarget(d, [orders], c, 300, 500).kind, 'handle');
  d.select(null);
  assert.equal(pressTarget(d, [orders], c, 300, 500).kind, 'drawing', 'not selected: no handles, the drawing itself');
});

test('with a drawing tool picked, a press draws, whatever is under it', () => {
  const { c, d, orders } = scene();
  d.setTool('hline');
  assert.equal(pressTarget(d, [orders], c, 600, 495).kind, 'create');
  d.setTool(null);
  assert.equal(pressTarget(d, [orders], c, 700, 300).kind, null, 'nothing there: the chart pans');
});

test('a line drawn on an order\'s line (a horizontal line at its stop): a press still grabs the order\'s line', () => {
  const { c, d, orders } = scene();
  d.select(null);
  d.setTool('hline');
  d.down(c, 600, 495);
  d.up(c, 600, 495);
  d.select(null);
  assert.equal(pressTarget(d, [orders], c, 600, 495).kind, 'line', 'the order\'s line, not the drawing that runs along it');
  assert.equal(pressTarget(d, [orders], c, 350, 495).kind, 'drawing', 'over the long position, the position still wins');
  orders.lines = [];
  assert.equal(pressTarget(d, [orders], c, 600, 495).kind, 'drawing', 'with no order there, the line is a drawing like any other');
});

// A new order being previewed whose stop sits on an open trade's stop (same price, or a few pixels
// off): the new order is what the trader is setting up, so its line is the one a press takes.
test('a new order\'s line on an open trade\'s line: a press grabs the new order\'s line', () => {
  const orders = new TradeLayer({});
  orders.lines = [
    { y: 495, kind: 'trade', which: 'sl', trade: { ticket: 7 } },
    { y: 495, kind: 'preview', which: 'sl' },
  ];
  assert.equal(orders.hitLine(495).kind, 'preview', 'at the same price');
  orders.lines[1].y = 499;
  assert.equal(orders.hitLine(495).kind, 'preview', 'a few pixels off, still the new order');
  assert.equal(orders.hitLine(491).kind, 'trade', 'out of the new order\'s reach, the trade\'s line');
  orders.lines.pop();
  assert.equal(orders.hitLine(495).kind, 'trade', 'no new order: the trade\'s line');
});

test('a press on a new order\'s line over an open trade\'s line drags the new order', () => {
  const c = ctx();
  const levels = [];
  const orders = new TradeLayer({ setLevel: (which, p) => levels.push([which, p]) });
  orders.lines = [
    { y: 495, kind: 'trade', which: 'sl', trade: { ticket: 7 } },
    { y: 496, kind: 'preview', which: 'sl' },
  ];
  const t = pressTarget(new Drawings(), [orders], c, 600, 495);
  assert.equal(t.kind, 'line');
  assert.ok(t.layer.down(c, 600, 495));
  t.layer.move(c, 600, 480);
  assert.deepEqual(levels.at(-1), ['sl', 520], 'the new order\'s stop moved, not the trade\'s');
});
