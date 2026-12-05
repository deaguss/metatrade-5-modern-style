import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positionPath } from '../web/js/position.js';

// Hourly bars from their open, high, low and close.
const bars = (...ohlc) => ohlc.map(([o, h, l, c], i) => ({ t: 3600 * (i + 1), o, h, l, c }));
const at = (i) => 3600 * (i + 1);

test('a long that reaches its target ends there', () => {
  const b = bars([100, 101, 99, 100], [100, 103, 99.5, 102], [102, 106, 101, 105], [105, 107, 104, 106]);
  const p = positionPath({ side: 1, entry: 100, stop: 98, target: 105, bars: b, from: at(0), to: at(3), price: 106 });
  assert.deepEqual(p, { fill: 0, end: 2, exit: 105, outcome: 'target' });
});

test('a bar that reaches both the stop and the target counts as the stop', () => {
  const b = bars([100, 101, 99, 100], [100, 106, 97, 101]);
  const p = positionPath({ side: 1, entry: 100, stop: 98, target: 105, bars: b, from: at(0), to: at(1), price: 101 });
  assert.deepEqual(p, { fill: 0, end: 1, exit: 98, outcome: 'stop' });
});

test('a position whose entry the price never reached has no path', () => {
  const b = bars([100, 101, 99, 100], [100, 102, 99.5, 101]);
  assert.equal(positionPath({ side: 1, entry: 95, stop: 93, target: 99, bars: b, from: at(0), to: at(1), price: 101 }), null);
});

test('the entry can fill on a later bar, and a position that has not ended is open at the price', () => {
  const b = bars([100, 101, 99, 100], [100, 100.5, 97.5, 98], [98, 99, 97.8, 98.6]);
  const p = positionPath({ side: 1, entry: 98, stop: 96, target: 104, bars: b, from: at(0), to: at(9), price: 98.55 });
  assert.deepEqual(p, { fill: 1, end: 2, exit: 98.55, outcome: 'open' });
});

test('a position whose right edge comes before the last bar ends there, at that bar\'s close', () => {
  const b = bars([100, 101, 99, 100], [100, 102, 99.5, 101], [101, 103, 100, 102.5], [102.5, 110, 102, 109]);
  const p = positionPath({ side: 1, entry: 100, stop: 98, target: 105, bars: b, from: at(0), to: at(2), price: 109 });
  assert.deepEqual(p, { fill: 0, end: 2, exit: 102.5, outcome: 'end' });
});

test('a short reaches its target below and its stop above', () => {
  const b = bars([100, 101, 99, 100], [100, 100.5, 97, 97.5], [97.5, 98, 94, 95]);
  const win = positionPath({ side: -1, entry: 100, stop: 102, target: 95, bars: b, from: at(0), to: at(2), price: 95 });
  assert.deepEqual(win, { fill: 0, end: 2, exit: 95, outcome: 'target' });
  const lose = positionPath({ side: -1, entry: 97.5, stop: 99, target: 90, bars: bars([97, 98, 97, 97.5], [97.5, 99.5, 97, 99]), from: at(0), to: at(1), price: 99 });
  assert.deepEqual(lose, { fill: 0, end: 1, exit: 99, outcome: 'stop' });
});

test('the fill bar\'s own high and low do not end the position', () => {
  const b = bars([100, 106, 97, 100], [100, 101, 99, 100.5]);
  const p = positionPath({ side: 1, entry: 100, stop: 98, target: 105, bars: b, from: at(0), to: at(5), price: 100.4 });
  assert.deepEqual(p, { fill: 0, end: 1, exit: 100.4, outcome: 'open' });
});

test('the edges may be dragged either way round', () => {
  const b = bars([100, 101, 99, 100], [100, 103, 99.5, 102], [102, 106, 101, 105]);
  const p = positionPath({ side: 1, entry: 100, stop: 98, target: 105, bars: b, from: at(2), to: at(0), price: 105 });
  assert.deepEqual(p, { fill: 0, end: 2, exit: 105, outcome: 'target' });
});

test('a price past the target or stop on the last bar ends the position at that level', () => {
  const b = bars([100, 101, 99, 100]);
  const p = { side: 1, entry: 100, stop: 98, target: 105, bars: b, from: at(0), to: at(5) };
  assert.deepEqual(positionPath({ ...p, price: 105.5 }), { fill: 0, end: 0, exit: 105, outcome: 'target' });
  assert.deepEqual(positionPath({ ...p, price: 97 }), { fill: 0, end: 0, exit: 98, outcome: 'stop' });
});
