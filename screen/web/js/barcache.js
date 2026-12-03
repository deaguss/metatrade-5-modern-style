// The charts left a moment ago, kept in the page: going back to a timeframe or a symbol shows its bars
// at once, and only the bars since are asked of MT5. One chart has a kept series at a time (taken
// out while it is shown, put back when the chart moves on), so two charts never share one.
import { tfSeconds } from './timeframes.js';

const keyOf = (symbol, tf) => symbol + '\n' + tf;

export class BarCache {
  constructor(max = 24) {
    this.max = max;
    this.kept = new Map();     // key -> Series, the one used last at the end
    this.flying = new Map();   // key -> the answer on its way
  }

  // A chart's series, kept for later (the oldest kept goes when there are too many).
  put(series) {
    if (!series || !series.length) return;
    const k = keyOf(series.symbol, series.tf);
    this.kept.delete(k);
    this.kept.set(k, series);
    while (this.kept.size > this.max) this.kept.delete(this.kept.keys().next().value);
  }

  // The kept series of a chart, taken out; null when there is none.
  take(symbol, tf) {
    const k = keyOf(symbol, tf);
    const s = this.kept.get(k) || null;
    this.kept.delete(k);
    return s;
  }

  has(symbol, tf) {
    return this.kept.has(keyOf(symbol, tf));
  }

  // One request for a chart at a time: asked again while the first answer is on its way, the same
  // answer. make() sends the request (a promise).
  once(symbol, tf, make) {
    const k = keyOf(symbol, tf);
    if (this.flying.has(k)) return this.flying.get(k);
    let p;
    try {
      p = Promise.resolve(make());   // sent now, not on a later turn
    } catch (e) {
      p = Promise.reject(e);
    }
    this.flying.set(k, p);
    const done = () => {
      if (this.flying.get(k) === p) this.flying.delete(k);
    };
    p.then(done, done);
    return p;
  }
}

// How many bars to ask for to bring a kept series up to now (server time, seconds): the ones since
// its last bar, that last bar again (it may have changed) and one spare; at most max.
export function barsToAsk(series, nowSec, max) {
  const since = Math.floor((nowSec - series.last.t) / tfSeconds(series.tf));
  return Math.min(max, Math.max(2, since + 2));
}
