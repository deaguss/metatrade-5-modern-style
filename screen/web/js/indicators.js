// Indicators: their values from the bars ({t, o, h, l, c, v}, oldest first), worked out here in the
// page, and how each one looks (its lines, colours and inputs; studies.js draws them). Each value list
// is as long as the bars; NaN where there is no value yet.

const nan = (n) => new Array(n).fill(NaN);

// The simple average of the last n values, from where the values start (NaN values in front).
export function sma(src, n) {
  const out = nan(src.length);
  let first = 0;
  while (first < src.length && Number.isNaN(src[first])) first++;
  let sum = 0;
  for (let i = first; i < src.length; i++) {
    sum += src[i];
    if (i - first >= n) sum -= src[i - n];
    if (i - first >= n - 1) out[i] = sum / n;
  }
  return out;
}

// An average that weighs the newest value by alpha, started from the simple average of the first n
// values (NaN values in front are skipped).
function smoothed(src, n, alpha) {
  const out = nan(src.length);
  let first = 0;
  while (first < src.length && Number.isNaN(src[first])) first++;
  if (first + n > src.length) return out;
  let v = 0;
  for (let i = first; i < first + n; i++) v += src[i];
  v /= n;
  out[first + n - 1] = v;
  for (let i = first + n; i < src.length; i++) {
    v = alpha * src[i] + (1 - alpha) * v;
    out[i] = v;
  }
  return out;
}

export const ema = (src, n) => smoothed(src, n, 2 / (n + 1));
export const rma = (src, n) => smoothed(src, n, 1 / n);

export function wma(src, n) {
  const out = nan(src.length);
  const total = (n * (n + 1)) / 2;
  for (let i = n - 1; i < src.length; i++) {
    let s = 0;
    for (let k = 0; k < n; k++) s += src[i - k] * (n - k);
    out[i] = s / total;
  }
  return out;
}

const AVERAGES = { sma, ema, wma, rma };

// The standard deviation of the last n values (of the whole window, as charting sites use).
export function stdev(src, n) {
  const mean = sma(src, n);
  const out = nan(src.length);
  for (let i = n - 1; i < src.length; i++) {
    let s = 0;
    for (let k = 0; k < n; k++) s += (src[i - k] - mean[i]) ** 2;
    out[i] = Math.sqrt(s / n);
  }
  return out;
}

// The price an indicator is worked out on.
export const SOURCES = [['close', 'Close'], ['open', 'Open'], ['high', 'High'], ['low', 'Low'], ['hl2', '(H + L) / 2'], ['hlc3', '(H + L + C) / 3'], ['ohlc4', '(O + H + L + C) / 4']];
function source(bars, which) {
  switch (which) {
    case 'open': return bars.map((b) => b.o);
    case 'high': return bars.map((b) => b.h);
    case 'low': return bars.map((b) => b.l);
    case 'hl2': return bars.map((b) => (b.h + b.l) / 2);
    case 'hlc3': return bars.map((b) => (b.h + b.l + b.c) / 3);
    case 'ohlc4': return bars.map((b) => (b.o + b.h + b.l + b.c) / 4);
    default: return bars.map((b) => b.c);
  }
}

export const STUDIES = {
  ma: {
    name: 'Moving Average',
    pane: false,
    params: { kind: 'sma', length: 20, source: 'close' },
    calc(bars, p) {
      return { ma: (AVERAGES[p.kind] || sma)(source(bars, p.source), p.length) };
    },
  },
  bb: {
    name: 'Bollinger Bands',
    pane: false,
    params: { length: 20, mult: 2, source: 'close' },
    calc(bars, p) {
      const src = source(bars, p.source);
      const basis = sma(src, p.length);
      const sd = stdev(src, p.length);
      return { basis, upper: basis.map((m, i) => m + p.mult * sd[i]), lower: basis.map((m, i) => m - p.mult * sd[i]) };
    },
  },
  rsi: {
    name: 'Relative Strength Index',
    pane: true,
    params: { length: 14, source: 'close' },
    calc(bars, p) {
      return { rsi: rsiOf(source(bars, p.source), p.length) };
    },
  },
  macd: {
    name: 'MACD',
    pane: true,
    params: { fast: 12, slow: 26, signal: 9, source: 'close' },
    calc(bars, p) {
      const src = source(bars, p.source);
      const f = ema(src, p.fast);
      const s = ema(src, p.slow);
      const macd = f.map((v, i) => v - s[i]);
      const signal = ema(macd, p.signal);
      return { macd, signal, hist: macd.map((v, i) => v - signal[i]) };
    },
  },
  stoch: {
    name: 'Stochastic',
    pane: true,
    params: { k: 14, smooth: 1, d: 3 },
    calc(bars, p) {
      const raw = stochOf(bars.map((b) => b.c), bars.map((b) => b.h), bars.map((b) => b.l), p.k);
      const k = p.smooth > 1 ? sma(raw, p.smooth) : raw;
      return { k, d: sma(k, p.d) };
    },
  },
  atr: {
    name: 'Average True Range',
    pane: true,
    params: { length: 14 },
    calc(bars, p) {
      return { atr: atrOf(bars, p.length) };
    },
  },
  keltner: {
    name: 'Keltner Channels',
    pane: false,
    params: { length: 20, mult: 2, atrLength: 10 },
    calc(bars, p) {
      const basis = ema(bars.map((b) => b.c), p.length);
      const a = atrOf(bars, p.atrLength);
      return { basis, upper: basis.map((m, i) => m + p.mult * a[i]), lower: basis.map((m, i) => m - p.mult * a[i]) };
    },
  },
  supertrend: {
    name: 'Supertrend',
    pane: false,
    params: { length: 10, factor: 3 },
    // The band below the price (up) while it rises, the band above (down) while it falls. A band only
    // moves toward the price; the trend turns when the close crosses the band.
    calc(bars, p) {
      const a = atrOf(bars, p.length);
      const up = nan(bars.length);
      const down = nan(bars.length);
      let lo = 0;
      let hi = 0;
      let dir = 0;   // 1 rising, -1 falling, 0 not yet
      for (let i = 0; i < bars.length; i++) {
        if (Number.isNaN(a[i])) continue;
        const b = bars[i];
        const mid = (b.h + b.l) / 2;
        const prevClose = i ? bars[i - 1].c : b.c;
        const l = mid - p.factor * a[i];
        const h = mid + p.factor * a[i];
        lo = l > lo || prevClose < lo ? l : lo;
        hi = h < hi || prevClose > hi || !hi ? h : hi;
        if (dir === 0) dir = -1;
        else if (dir === -1) dir = b.c > hi ? 1 : -1;
        else dir = b.c < lo ? -1 : 1;
        if (dir === 1) up[i] = lo;
        else down[i] = hi;
      }
      return { up, down };
    },
  },
  donchian: {
    name: 'Donchian Channels',
    pane: false,
    params: { length: 20 },
    calc(bars, p) {
      const upper = highest(bars.map((b) => b.h), p.length);
      const lower = lowest(bars.map((b) => b.l), p.length);
      return { upper, lower, basis: upper.map((u, i) => (u + lower[i]) / 2) };
    },
  },
  willr: {
    name: 'Williams %R',
    pane: true,
    params: { length: 14 },
    calc(bars, p) {
      return { r: stochOf(bars.map((b) => b.c), bars.map((b) => b.h), bars.map((b) => b.l), p.length).map((v) => v - 100) };
    },
  },
  cci: {
    name: 'Commodity Channel Index',
    pane: true,
    params: { length: 20 },
    calc(bars, p) {
      const n = p.length;
      const tp = source(bars, 'hlc3');
      const avg = sma(tp, n);
      const cci = nan(bars.length);
      for (let i = n - 1; i < bars.length; i++) {
        let dev = 0;
        for (let k = 0; k < n; k++) dev += Math.abs(tp[i - k] - avg[i]);
        dev /= n;
        cci[i] = dev ? (tp[i] - avg[i]) / (0.015 * dev) : 0;
      }
      return { cci };
    },
  },
  mom: {
    name: 'Momentum',
    pane: true,
    params: { length: 10, source: 'close' },
    calc(bars, p) {
      const src = source(bars, p.source);
      return { mom: src.map((v, i) => (i >= p.length ? v - src[i - p.length] : NaN)) };
    },
  },
  adx: {
    name: 'ADX and DMI',
    pane: true,
    params: { length: 14, smoothing: 14 },
    calc(bars, p) {
      const n = bars.length;
      const plusDM = nan(n);
      const minusDM = nan(n);
      for (let i = 1; i < n; i++) {
        const up = bars[i].h - bars[i - 1].h;
        const down = bars[i - 1].l - bars[i].l;
        plusDM[i] = up > down && up > 0 ? up : 0;
        minusDM[i] = down > up && down > 0 ? down : 0;
      }
      // none at the first bar, like the moves up and down: the averages start together
      const tr = trueRange(bars).map((v, i) => (i ? v : NaN));
      const trs = rma(tr, p.length);
      const plus = rma(plusDM, p.length).map((v, i) => (trs[i] ? (100 * v) / trs[i] : NaN));
      const minus = rma(minusDM, p.length).map((v, i) => (trs[i] ? (100 * v) / trs[i] : NaN));
      const gap = plus.map((v, i) => Math.abs(v - minus[i]) / (v + minus[i] || 1));
      return { plus, minus, adx: rma(gap, p.smoothing).map((v) => v * 100) };
    },
  },
  psar: {
    name: 'Parabolic SAR',
    pane: false,
    params: { start: 0.02, step: 0.02, max: 0.2 },
    calc(bars, p) {
      const sar = nan(bars.length);
      if (bars.length < 2) return { sar };
      let below = bars[1].c > bars[0].c;   // the dots under a rise
      let extreme = below ? bars[1].h : bars[1].l;
      let v = below ? bars[0].l : bars[0].h;
      let acc = p.start;
      for (let i = 1; i < bars.length; i++) {
        const b = bars[i];
        let first = i === 1;
        v += acc * (extreme - v);
        if (below && v > b.l) {
          [first, below, v, extreme, acc] = [true, false, Math.max(b.h, extreme), b.l, p.start];
        } else if (!below && v < b.h) {
          [first, below, v, extreme, acc] = [true, true, Math.min(b.l, extreme), b.h, p.start];
        }
        if (!first) {
          if (below && b.h > extreme) [extreme, acc] = [b.h, Math.min(acc + p.step, p.max)];
          else if (!below && b.l < extreme) [extreme, acc] = [b.l, Math.min(acc + p.step, p.max)];
        }
        // never inside the last two bars
        if (below) v = Math.min(v, bars[i - 1].l, i > 1 ? bars[i - 2].l : Infinity);
        else v = Math.max(v, bars[i - 1].h, i > 1 ? bars[i - 2].h : -Infinity);
        sar[i] = v;
      }
      return { sar };
    },
  },
  ichimoku: {
    name: 'Ichimoku Cloud',
    pane: false,
    params: { conversion: 9, base: 26, spanB: 52, displacement: 26 },
    calc(bars, p) {
      const h = bars.map((b) => b.h);
      const l = bars.map((b) => b.l);
      const mid = (n) => {
        const hh = highest(h, n);
        const ll = lowest(l, n);
        return hh.map((v, i) => (v + ll[i]) / 2);
      };
      const conversion = mid(p.conversion);
      const base = mid(p.base);
      return { conversion, base, spanA: conversion.map((v, i) => (v + base[i]) / 2), spanB: mid(p.spanB), lagging: bars.map((b) => b.c) };
    },
    // the cloud ahead of the bars, the lagging line behind them
    shift: (p) => ({ spanA: p.displacement - 1, spanB: p.displacement - 1, lagging: -(p.displacement - 1) }),
  },
  vwap: {
    name: 'VWAP',
    pane: false,
    params: {},
    // The volume-weighted average of the typical price since the day began (the server's day, by
    // the bars' times). MT5 gives tick volume for most symbols: the ticks, not the lots traded.
    calc(bars) {
      const vwap = nan(bars.length);
      let day = NaN;
      let pv = 0;
      let vol = 0;
      bars.forEach((b, i) => {
        const d = Math.floor(b.t / 86400);
        if (d !== day) [day, pv, vol] = [d, 0, 0];
        const v = b.v > 0 ? b.v : 1;
        pv += ((b.h + b.l + b.c) / 3) * v;
        vol += v;
        vwap[i] = pv / vol;
      });
      return { vwap };
    },
  },
  volume: {
    name: 'Volume',
    pane: true,
    params: { length: 20 },
    calc(bars, p) {
      const vol = bars.map((b) => b.v || 0);
      return { vol, ma: sma(vol, p.length) };
    },
  },
  obv: {
    name: 'On Balance Volume',
    pane: true,
    params: {},
    calc(bars) {
      let sum = 0;
      return { obv: bars.map((b, i) => (sum += i === 0 ? 0 : b.c > bars[i - 1].c ? b.v || 0 : b.c < bars[i - 1].c ? -(b.v || 0) : 0)) };
    },
  },
  stochrsi: {
    name: 'Stochastic RSI',
    pane: true,
    params: { rsiLength: 14, stochLength: 14, k: 3, d: 3, source: 'close' },
    calc(bars, p) {
      const r = rsiOf(source(bars, p.source), p.rsiLength);
      const raw = stochOf(r, r, r, p.stochLength);
      const k = p.k > 1 ? sma(raw, p.k) : raw;
      return { k, d: sma(k, p.d) };
    },
  },
};

// How many bars each plot of an indicator is drawn ahead (+) or behind (-) its bar.
export function shiftOf(type, params = {}) {
  const st = STUDIES[type];
  return st && st.shift ? st.shift({ ...st.params, ...params }) : {};
}

// The true range of each bar: its high-low range, or the gap from the close before when larger.
export function trueRange(bars) {
  return bars.map((b, i) => (i ? Math.max(b.h - b.l, Math.abs(b.h - bars[i - 1].c), Math.abs(b.l - bars[i - 1].c)) : b.h - b.l));
}
export const atrOf = (bars, n) => rma(trueRange(bars), n);

// Highest and lowest of the last n values.
export function highest(src, n) {
  const out = nan(src.length);
  for (let i = n - 1; i < src.length; i++) {
    let m = -Infinity;
    for (let k = 0; k < n; k++) m = Math.max(m, src[i - k]);
    out[i] = m;
  }
  return out;
}
export function lowest(src, n) {
  const out = nan(src.length);
  for (let i = n - 1; i < src.length; i++) {
    let m = Infinity;
    for (let k = 0; k < n; k++) m = Math.min(m, src[i - k]);
    out[i] = m;
  }
  return out;
}

// Where v sits in the range of the last n bars, 0 to 100 (50 when the range is flat).
function stochOf(v, h, l, n) {
  const hh = highest(h, n);
  const ll = lowest(l, n);
  return v.map((x, i) => (Number.isNaN(hh[i]) ? NaN : hh[i] === ll[i] ? 50 : ((x - ll[i]) / (hh[i] - ll[i])) * 100));
}

// Wilder's RSI: the average gain against the average loss, from the first change on.
export function rsiOf(src, n) {
  const up = src.map((v, i) => (i ? Math.max(0, v - src[i - 1]) : NaN));
  const down = src.map((v, i) => (i ? Math.max(0, src[i - 1] - v) : NaN));
  const g = rma(up, n);
  const l = rma(down, n);
  return g.map((a, i) => (Number.isNaN(a) ? NaN : l[i] === 0 ? 100 : 100 - 100 / (1 + a / l[i])));
}

// The values of one indicator: {plot key: values}. params left out take the indicator's own.
export function compute(type, bars, params = {}) {
  const st = STUDIES[type];
  if (!st) throw new Error('No indicator called ' + type);
  return st.calc(bars, { ...st.params, ...params });
}

// ---- how each indicator looks, its inputs, and the list to pick from ----------------------------

const BLUE = '#2962ff';
const ORANGE = '#ff6d00';
const UP = '#089981';
const DOWN = '#f23645';
const PURPLE = '#7e57c2';
const line = (key, label, color, width = 1, extra = {}) => ({ key, label, color, width, kind: 'line', ...extra });
const num = (key, label, min = 1, max = 500, step = 1) => ({ key, label, type: 'number', min, max, step });
const SOURCE_INPUT = { key: 'source', label: 'Source', type: 'select', options: SOURCES };
const KINDS = { sma: 'SMA', ema: 'EMA', wma: 'WMA', rma: 'SMMA' };

const LOOKS = {
  ma: {
    plots: [line('ma', 'MA', ORANGE, 2)],
    inputs: [{ key: 'kind', label: 'Type', type: 'select', options: Object.entries(KINDS).map(([k, v]) => [k, v]) }, num('length', 'Length'), SOURCE_INPUT],
    label: (p) => (KINDS[p.kind] || 'MA') + ' ' + p.length + (p.source !== 'close' ? ' ' + p.source : ''),
  },
  bb: {
    plots: [line('basis', 'Basis', ORANGE), line('upper', 'Upper', BLUE), line('lower', 'Lower', BLUE)],
    fills: [{ a: 'upper', b: 'lower', color: 'rgba(41, 98, 255, 0.07)' }],
    inputs: [num('length', 'Length'), num('mult', 'Standard deviations', 0.1, 10, 0.1), SOURCE_INPUT],
    label: (p) => 'BB ' + p.length + ' ' + p.mult,
  },
  keltner: {
    plots: [line('basis', 'Basis', BLUE), line('upper', 'Upper', BLUE), line('lower', 'Lower', BLUE)],
    fills: [{ a: 'upper', b: 'lower', color: 'rgba(41, 98, 255, 0.06)' }],
    inputs: [num('length', 'EMA length'), num('mult', 'ATR multiplier', 0.1, 10, 0.1), num('atrLength', 'ATR length')],
    label: (p) => 'KC ' + p.length + ' ' + p.mult,
  },
  donchian: {
    plots: [line('upper', 'Upper', BLUE), line('lower', 'Lower', BLUE), line('basis', 'Basis', ORANGE)],
    fills: [{ a: 'upper', b: 'lower', color: 'rgba(41, 98, 255, 0.06)' }],
    inputs: [num('length', 'Length')],
    label: (p) => 'DC ' + p.length,
  },
  supertrend: {
    plots: [line('up', 'Up trend', UP, 2, { sparse: true }), line('down', 'Down trend', DOWN, 2, { sparse: true })],
    inputs: [num('length', 'ATR length'), num('factor', 'Factor', 0.1, 20, 0.1)],
    label: (p) => 'Supertrend ' + p.length + ' ' + p.factor,
  },
  psar: {
    plots: [{ key: 'sar', label: 'SAR', color: BLUE, width: 2, kind: 'dots' }],
    inputs: [num('start', 'Start', 0.001, 1, 0.001), num('step', 'Increment', 0.001, 1, 0.001), num('max', 'Maximum', 0.01, 1, 0.01)],
    label: (p) => 'SAR ' + p.start + ' ' + p.step + ' ' + p.max,
  },
  ichimoku: {
    plots: [line('conversion', 'Conversion line', BLUE), line('base', 'Base line', '#b71c1c'), line('lagging', 'Lagging span', '#43a047'),
      line('spanA', 'Leading span A', '#a5d6a7'), line('spanB', 'Leading span B', '#ef9a9a')],
    fills: [{ a: 'spanA', b: 'spanB', color: 'rgba(67, 160, 71, 0.12)', below: 'rgba(244, 67, 54, 0.12)' }],
    inputs: [num('conversion', 'Conversion line length'), num('base', 'Base line length'), num('spanB', 'Leading span B length'), num('displacement', 'Lagging span shift')],
    label: (p) => 'Ichimoku ' + p.conversion + ' ' + p.base + ' ' + p.spanB + ' ' + p.displacement,
  },
  vwap: {
    plots: [line('vwap', 'VWAP', BLUE, 2)],
    inputs: [],
    label: () => 'VWAP',
  },
  rsi: {
    plots: [line('rsi', 'RSI', PURPLE)],
    levels: [70, 50, 30],
    range: [0, 100],
    band: [30, 70],
    inputs: [num('length', 'Length'), SOURCE_INPUT],
    label: (p) => 'RSI ' + p.length,
  },
  macd: {
    plots: [{ key: 'hist', label: 'Histogram', color: '#26a69a', down: '#ef5350', kind: 'hist' }, line('macd', 'MACD', BLUE), line('signal', 'Signal', ORANGE)],
    levels: [0],
    inputs: [num('fast', 'Fast length'), num('slow', 'Slow length'), num('signal', 'Signal length'), SOURCE_INPUT],
    label: (p) => 'MACD ' + p.fast + ' ' + p.slow + ' ' + p.signal,
  },
  stoch: {
    plots: [line('k', '%K', BLUE), line('d', '%D', ORANGE)],
    levels: [80, 20],
    range: [0, 100],
    band: [20, 80],
    inputs: [num('k', '%K length'), num('smooth', '%K smoothing'), num('d', '%D smoothing')],
    label: (p) => 'Stoch ' + p.k + ' ' + p.smooth + ' ' + p.d,
  },
  stochrsi: {
    plots: [line('k', 'K', BLUE), line('d', 'D', ORANGE)],
    levels: [80, 20],
    range: [0, 100],
    band: [20, 80],
    inputs: [num('k', 'K'), num('d', 'D'), num('rsiLength', 'RSI length'), num('stochLength', 'Stochastic length'), SOURCE_INPUT],
    label: (p) => 'Stoch RSI ' + p.k + ' ' + p.d + ' ' + p.rsiLength + ' ' + p.stochLength,
  },
  atr: {
    plots: [line('atr', 'ATR', DOWN)],
    inputs: [num('length', 'Length')],
    label: (p) => 'ATR ' + p.length,
  },
  cci: {
    plots: [line('cci', 'CCI', BLUE)],
    levels: [100, 0, -100],
    band: [-100, 100],
    inputs: [num('length', 'Length')],
    label: (p) => 'CCI ' + p.length,
  },
  adx: {
    plots: [line('adx', 'ADX', '#ff5252', 2), line('plus', '+DI', BLUE), line('minus', '-DI', ORANGE)],
    levels: [25],
    inputs: [num('length', 'DI length'), num('smoothing', 'ADX smoothing')],
    label: (p) => 'ADX ' + p.length + ' ' + p.smoothing,
  },
  willr: {
    plots: [line('r', '%R', PURPLE)],
    levels: [-20, -50, -80],
    range: [-100, 0],
    band: [-80, -20],
    inputs: [num('length', 'Length')],
    label: (p) => '%R ' + p.length,
  },
  mom: {
    plots: [line('mom', 'Momentum', BLUE)],
    levels: [0],
    inputs: [num('length', 'Length'), SOURCE_INPUT],
    label: (p) => 'Mom ' + p.length,
  },
  volume: {
    plots: [{ key: 'vol', label: 'Volume', color: 'rgba(8, 153, 129, 0.5)', down: 'rgba(242, 54, 69, 0.5)', kind: 'hist', byBar: true }, line('ma', 'Average', BLUE)],
    inputs: [num('length', 'Average length')],
    label: (p) => 'Vol ' + p.length,
  },
  obv: {
    plots: [line('obv', 'OBV', BLUE)],
    inputs: [],
    label: () => 'OBV',
  },
};
for (const [type, look] of Object.entries(LOOKS)) Object.assign(STUDIES[type], look);

// The list to pick from: some indicators twice under the names traders search for.
export const GROUPS = ['Moving averages', 'Bands and channels', 'Trend', 'Oscillators', 'Volume'];
export const CATALOG = [
  { name: 'Moving Average Simple (SMA)', type: 'ma', params: { kind: 'sma' }, group: 0 },
  { name: 'Moving Average Exponential (EMA)', type: 'ma', params: { kind: 'ema' }, group: 0 },
  { name: 'Moving Average Weighted (WMA)', type: 'ma', params: { kind: 'wma' }, group: 0 },
  { name: 'Smoothed Moving Average (SMMA)', type: 'ma', params: { kind: 'rma' }, group: 0 },
  { name: 'Bollinger Bands', type: 'bb', params: {}, group: 1 },
  { name: 'Keltner Channels', type: 'keltner', params: {}, group: 1 },
  { name: 'Donchian Channels', type: 'donchian', params: {}, group: 1 },
  { name: 'VWAP (Volume Weighted Average Price)', type: 'vwap', params: {}, group: 1 },
  { name: 'Supertrend', type: 'supertrend', params: {}, group: 2 },
  { name: 'Parabolic SAR', type: 'psar', params: {}, group: 2 },
  { name: 'Ichimoku Cloud', type: 'ichimoku', params: {}, group: 2 },
  { name: 'ADX and DMI (Average Directional Index)', type: 'adx', params: {}, group: 2 },
  { name: 'Relative Strength Index (RSI)', type: 'rsi', params: {}, group: 3 },
  { name: 'MACD', type: 'macd', params: {}, group: 3 },
  { name: 'Stochastic', type: 'stoch', params: {}, group: 3 },
  { name: 'Stochastic RSI', type: 'stochrsi', params: {}, group: 3 },
  { name: 'Commodity Channel Index (CCI)', type: 'cci', params: {}, group: 3 },
  { name: 'Williams %R', type: 'willr', params: {}, group: 3 },
  { name: 'Momentum', type: 'mom', params: {}, group: 3 },
  { name: 'Average True Range (ATR)', type: 'atr', params: {}, group: 3 },
  { name: 'Volume', type: 'volume', params: {}, group: 4 },
  { name: 'On Balance Volume (OBV)', type: 'obv', params: {}, group: 4 },
];
