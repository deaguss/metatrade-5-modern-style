import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compute, shiftOf, STUDIES, CATALOG } from '../web/js/indicators.js';

// Bars from closes only (open, high and low the same), a minute apart.
const closes = (list) => list.map((c, i) => ({ t: 1700000040 + i * 60, o: c, h: c, l: c, c, v: 1 }));
// Bars from [open, high, low, close, volume] rows.
const ohlc = (rows, step = 60) => rows.map(([o, h, l, c, v = 1], i) => ({ t: 1700000040 + i * step, o, h, l, c, v }));

// Values the same within eps, "not yet" (NaN) where expected is null.
function near(actual, expected, eps = 1e-4, what = '') {
  assert.equal(actual.length, expected.length, what + ': length');
  expected.forEach((e, i) => {
    if (e === null) assert.ok(Number.isNaN(actual[i]), what + '[' + i + '] should be empty, is ' + actual[i]);
    else assert.ok(Math.abs(actual[i] - e) <= eps, what + '[' + i + '] is ' + actual[i] + ', expected ' + e);
  });
}

test('moving averages: simple, exponential, weighted and Wilder\'s, over the last few closes', () => {
  const b = closes([1, 3, 2, 6, 4, 8]);
  near(compute('ma', b, { kind: 'sma', length: 3 }).ma, [null, null, 2, 3.66667, 4, 6], 1e-4, 'sma');
  near(compute('ma', b, { kind: 'ema', length: 3 }).ma, [null, null, 2, 4, 4, 6], 1e-4, 'ema');
  near(compute('ma', b, { kind: 'wma', length: 3 }).ma, [null, null, 2.16667, 4.16667, 4.33333, 6.33333], 1e-4, 'wma');
  near(compute('ma', b, { kind: 'rma', length: 3 }).ma, [null, null, 2, 3.33333, 3.55556, 5.03704], 1e-4, 'rma');
});

test('Bollinger Bands: the simple average, two standard deviations (of the whole window) above and below', () => {
  const r = compute('bb', closes([1, 3, 2, 6, 4, 8]), { length: 3, mult: 2 });
  near(r.basis, [null, null, 2, 3.66667, 4, 6], 1e-4, 'basis');
  near(r.upper, [null, null, 3.63299, 7.06601, 7.26599, 9.26599], 1e-4, 'upper');
  near(r.lower, [null, null, 0.36701, 0.26732, 0.73401, 2.73401], 1e-4, 'lower');
});

test('RSI: Wilder\'s average gain against average loss, from the first change on', () => {
  near(compute('rsi', closes([1, 3, 2, 6, 4, 8]), { length: 3 }).rsi, [null, null, null, 85.71429, 60, 78.94737], 1e-4, 'rsi');
  near(compute('rsi', closes([1, 2, 3, 4, 5]), { length: 2 }).rsi, [null, null, 100, 100, 100], 1e-9, 'only gains');
});

test('MACD: fast EMA minus slow EMA, its signal EMA, and the gap between them', () => {
  const r = compute('macd', closes([1, 3, 2, 6, 4, 8]), { fast: 2, slow: 3, signal: 2 });
  near(r.macd, [null, null, 0, 0.66667, 0.22222, 0.74074], 1e-4, 'macd');
  near(r.signal, [null, null, null, 0.33333, 0.25926, 0.58025], 1e-4, 'signal');
  near(r.hist, [null, null, null, 0.33333, -0.03704, 0.16049], 1e-4, 'hist');
});

test('Stochastic: where the close sits in the last bars\' high-low range, and its average', () => {
  const b = ohlc([[9, 10, 8, 9], [10, 11, 9, 10], [10, 12, 9, 11], [11, 12, 10, 10], [10, 13, 11, 13]]);
  const r = compute('stoch', b, { k: 3, smooth: 1, d: 2 });
  near(r.k, [null, null, 75, 33.33333, 100], 1e-4, 'k');
  near(r.d, [null, null, null, 54.16667, 66.66667], 1e-4, 'd');
});

// Highs, lows and closes for the range-based indicators: true ranges 2, 2, 3, 2, 3.
const RANGES = [[9, 10, 8, 9], [10, 11, 9, 10], [10, 12, 9, 11], [11, 12, 10, 10], [10, 13, 11, 13]];

test('ATR: Wilder\'s average of the true range (the gap from the close before counts)', () => {
  near(compute('atr', ohlc(RANGES), { length: 3 }).atr, [null, null, 2.33333, 2.22222, 2.48148], 1e-4, 'atr');
});

test('Keltner Channels: an EMA of the close with ATR bands', () => {
  const r = compute('keltner', ohlc(RANGES), { length: 3, mult: 2, atrLength: 3 });
  near(r.basis, [null, null, 10, 10, 11.5], 1e-4, 'basis');
  near(r.upper, [null, null, 14.66667, 14.44444, 16.46296], 1e-4, 'upper');
  near(r.lower, [null, null, 5.33333, 5.55556, 6.53704], 1e-4, 'lower');
});

test('Supertrend: the band above the price while it falls, and below once the close breaks it', () => {
  const r = compute('supertrend', ohlc(RANGES), { length: 3, factor: 1 });
  near(r.down, [null, null, 12.83333, 12.83333, null], 1e-4, 'down');
  near(r.up, [null, null, null, null, 9.51852], 1e-4, 'up');
});

test('Donchian Channels and Williams %R: the highest high and lowest low of the last bars', () => {
  const b = ohlc(RANGES);
  const dc = compute('donchian', b, { length: 3 });
  near(dc.upper, [null, null, 12, 12, 13], 1e-9, 'upper');
  near(dc.lower, [null, null, 8, 9, 9], 1e-9, 'lower');
  near(dc.basis, [null, null, 10, 10.5, 11], 1e-9, 'basis');
  near(compute('willr', b, { length: 3 }).r, [null, null, -25, -66.66667, 0], 1e-4, '%R');
});

test('CCI and Momentum: the typical price against its average, and the close against n bars back', () => {
  const b = ohlc(RANGES);
  near(compute('cci', b, { length: 3 }).cci, [null, null, 87.5, 50, 100], 1e-4, 'cci');
  near(compute('mom', b, { length: 2 }).mom, [null, null, 2, 0, 2], 1e-9, 'momentum');
});

test('ADX: +DI and -DI from the moves up and down against the true range, and how far apart they are', () => {
  const r = compute('adx', ohlc(RANGES.concat([[13, 12, 9, 9.5]])), { length: 3, smoothing: 2 });
  near(r.plus, [null, null, null, 28.57143, 30.43478, 17.07317], 1e-4, '+DI');
  near(r.minus, [null, null, null, 0, 0, 21.95122], 1e-4, '-DI');
  near(r.adx, [null, null, null, null, 100, 56.25], 1e-4, 'adx');
});

test('Parabolic SAR: trails below a rise, faster at each new high, and flips above when the low breaks it', () => {
  const r = compute('psar', ohlc(RANGES.concat([[13, 12, 9, 9.5]])), { start: 0.1, step: 0.1, max: 0.3 });
  near(r.sar, [null, 8, 8, 8.8, 9, 13], 1e-9, 'sar');
});

test('Ichimoku: mid-ranges of the last bars; the cloud drawn ahead, the lagging line behind', () => {
  const p = { conversion: 2, base: 3, spanB: 4, displacement: 2 };
  const r = compute('ichimoku', ohlc(RANGES), p);
  near(r.conversion, [null, 9.5, 10.5, 10.5, 11.5], 1e-9, 'conversion');
  near(r.base, [null, null, 10, 10.5, 11], 1e-9, 'base');
  near(r.spanA, [null, null, 10.25, 10.5, 11.25], 1e-9, 'span A');
  near(r.spanB, [null, null, null, 10, 11], 1e-9, 'span B');
  near(r.lagging, [9, 10, 11, 10, 13], 1e-9, 'lagging');
  assert.deepEqual(shiftOf('ichimoku', p), { spanA: 1, spanB: 1, lagging: -1 });
  assert.deepEqual(shiftOf('rsi', {}), {});
});

test('Volume, OBV and VWAP: volume as it is, added up by the close\'s direction, and weighting the day\'s prices', () => {
  const b = closes([1, 3, 2, 2, 5]).map((x, i) => ({ ...x, v: [10, 20, 30, 40, 50][i] }));
  const vol = compute('volume', b, { length: 2 });
  near(vol.vol, [10, 20, 30, 40, 50], 1e-9, 'volume');
  near(vol.ma, [null, 15, 25, 35, 45], 1e-9, 'volume average');
  near(compute('obv', b).obv, [0, 20, -10, -10, 40], 1e-9, 'obv');
  const day = 1700006400;   // a midnight; bars 12 hours apart: two of each day
  const v = [[10, 8, 9, 2], [12, 10, 11, 1], [20, 18, 19, 1], [22, 20, 21, 3]].map(([h, l, c, vv], i) => ({ t: day + i * 43200, o: c, h, l, c, v: vv }));
  near(compute('vwap', v).vwap, [9, 9.66667, 19, 20.5], 1e-4, 'vwap starts again each day');
});

test('Stochastic RSI: the Stochastic of the RSI', () => {
  const r = compute('stochrsi', closes([1, 3, 2, 6, 4, 8]), { rsiLength: 2, stochLength: 2, k: 1, d: 2 });
  near(r.k, [null, null, null, 100, 0, 100], 1e-6, 'k');
  near(r.d, [null, null, null, null, 50, 50], 1e-6, 'd');
});

test('a slow Stochastic: %K smoothed too, from where %K starts', () => {
  const r = compute('stoch', ohlc(RANGES), { k: 3, smooth: 2, d: 2 });
  near(r.k, [null, null, null, 54.16667, 66.66667], 1e-4, 'k');
  near(r.d, [null, null, null, null, 60.41667], 1e-4, 'd');
});

test('every indicator in the list draws the lines it names, with values once it has enough bars', () => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let price = 2000;
  const bars = Array.from({ length: 300 }, (_, i) => {
    const o = price;
    price += (rnd() - 0.5) * 8;
    const c = price;
    return { t: 1700006400 + i * 900, o, h: Math.max(o, c) + rnd() * 3, l: Math.min(o, c) - rnd() * 3, c, v: 50 + Math.round(rnd() * 500) };
  });
  assert.ok(CATALOG.length >= 15, 'a good number to choose from');
  for (const entry of CATALOG) {
    const st = STUDIES[entry.type];
    assert.ok(st, entry.name + ': its indicator exists');
    const values = compute(entry.type, bars, entry.params);
    assert.ok(st.plots.length > 0, entry.name + ': draws something');
    for (const plot of st.plots) {
      const v = values[plot.key];
      assert.ok(Array.isArray(v) && v.length === bars.length, entry.name + ' ' + plot.key + ': one value per bar');
      if (!plot.sparse) assert.ok(v.slice(-40).every(Number.isFinite), entry.name + ' ' + plot.key + ': values at the end');
    }
  }
});
