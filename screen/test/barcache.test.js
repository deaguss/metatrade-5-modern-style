import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BarCache, barsToAsk } from '../web/js/barcache.js';
import { Series } from '../web/js/series.js';

const row = (t, c = 1) => [t, c, c + 1, c - 1, c, 10];
function series(symbol, tf, times) {
  const s = new Series(symbol, tf, 2);
  s.setHistory(times.map((t) => row(t)), false);
  return s;
}

test('a chart left is kept, and opening it again takes it back at once', () => {
  const cache = new BarCache(3);
  const s = series('XAUUSD', 'H1', [3600, 7200]);
  cache.put(s);
  assert.equal(cache.take('XAUUSD', 'H1'), s);
  assert.equal(cache.take('XAUUSD', 'H1'), null, 'taken: one chart has it at a time');
  assert.equal(cache.take('XAUUSD', 'H4'), null, 'another timeframe is another chart');
  cache.put(new Series('EURUSD', 'H1', 5));
  assert.equal(cache.take('EURUSD', 'H1'), null, 'a chart without bars is not kept');
});

test('only the charts used last are kept', () => {
  const cache = new BarCache(2);
  const [a, b, c] = ['M1', 'M5', 'M15'].map((tf) => series('XAUUSD', tf, [0, 60]));
  cache.put(a);
  cache.put(b);
  cache.put(c);
  assert.equal(cache.take('XAUUSD', 'M1'), null, 'the oldest went');
  assert.equal(cache.take('XAUUSD', 'M5'), b);
  assert.equal(cache.take('XAUUSD', 'M15'), c);
});

test('what to ask MT5 for: the bars since the last one kept (the last again, it may have changed)', () => {
  const s = series('EURUSD', 'M15', [0, 900, 1800]);
  assert.equal(barsToAsk(s, 1800 + 10, 3000), 2, 'still the same bar');
  assert.equal(barsToAsk(s, 1800 + 900 * 5 + 10, 3000), 7, 'five newer bars');
  assert.equal(barsToAsk(s, 1800 + 900 * 100000, 3000), 3000, 'kept too long ago: a whole chart');
});

test('the newer bars from MT5 replace the last ones kept and add the new ones', () => {
  const s = series('EURUSD', 'M15', [0, 900, 1800]);
  assert.equal(s.merge([row(1800, 5), row(2700, 6)]), 'merged');
  assert.deepEqual(s.bars.map((b) => [b.t, b.c]), [[0, 1], [900, 1], [1800, 5], [2700, 6]]);
  const gap = series('EURUSD', 'M15', [0, 900, 1800]);
  assert.equal(gap.merge([row(90000, 7), row(90900, 8)]), 'replaced', 'a gap MT5 did not fill: the new bars alone');
  assert.deepEqual(gap.bars.map((b) => b.t), [90000, 90900]);
  assert.equal(gap.done, false, 'older bars can be asked for again');
});

test('a chart asked for twice while the first answer is on its way: MT5 is asked once', async () => {
  const cache = new BarCache(4);
  let asked = 0;
  let answer;
  const make = () => {
    asked++;
    return new Promise((resolve) => (answer = resolve));
  };
  const one = cache.once('XAUUSD', 'H1', make);
  const two = cache.once('XAUUSD', 'H1', make);
  answer('bars');
  assert.deepEqual(await Promise.all([one, two]), ['bars', 'bars']);
  assert.equal(asked, 1);
  await cache.once('XAUUSD', 'H1', () => {
    asked++;
    return 'again';
  });
  assert.equal(asked, 2, 'once answered, a new ask goes out');
});
