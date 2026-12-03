// The indicators on one chart: which ones (each with its inputs and the look of its lines), their
// values (worked out again only when the bars or the inputs change), and drawing them: on the bars
// (an overlay), or in a pane of their own under the chart. The chart lays out the panes.
import { STUDIES, compute, shiftOf } from './indicators.js';
import { clone, uid } from './util.js';
import { priceTicks } from './scale.js';

const LEVEL = 'rgba(120, 123, 134, 0.7)';
const BAND = 'rgba(126, 87, 194, 0.07)';

// A new indicator of a type, with its own inputs (params changes some) and its lines' looks.
export function newStudy(type, params = {}) {
  const def = STUDIES[type];
  const look = {};
  for (const pl of def.plots) look[pl.key] = { color: pl.color, width: pl.width || 1, show: true };
  return { id: uid(), type, params: { ...clone(def.params), ...clone(params) }, look, hidden: false, height: 0 };
}

// Indicators as saved, checked: unknown ones left out, what is missing filled in.
export function readStudies(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((s) => s && STUDIES[s.type]).map((s) => {
    const fresh = newStudy(s.type, s.params && typeof s.params === 'object' ? s.params : {});
    for (const k of Object.keys(fresh.look)) if (s.look && s.look[k]) fresh.look[k] = { ...fresh.look[k], ...s.look[k] };
    return { ...fresh, id: typeof s.id === 'string' && s.id ? s.id : fresh.id, hidden: !!s.hidden, height: Number(s.height) > 0 ? Math.round(Number(s.height)) : 0 };
  });
}

// A value as the panes' scales and legends show it: big ones short (1.2K, 3.4M), small ones with the
// decimals their size needs.
export function valueText(v, span) {
  if (!Number.isFinite(v)) return 'n/a';
  const a = Math.abs(v);
  if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return (v / 1e3).toFixed(1) + 'K';
  const s = Number.isFinite(span) && span > 0 ? span : a;
  return v.toFixed(s >= 50 ? 1 : s >= 1 ? 2 : s >= 0.01 ? 4 : 6);
}

export class Studies {
  constructor() {
    this.list = [];
    this.cache = new Map();   // id -> {key, values, shift}
  }

  load(list) {
    this.list = readStudies(list);
    this.cache.clear();
  }

  add(type, params) {
    const s = newStudy(type, params);
    this.list.push(s);
    return s;
  }

  get(id) {
    return this.list.find((s) => s.id === id) || null;
  }

  remove(id) {
    this.list = this.list.filter((s) => s.id !== id);
    this.cache.delete(id);
  }

  // Up or down among the panes (or the overlays); true when it moved.
  move(id, by) {
    const s = this.get(id);
    if (!s) return false;
    const same = this.list.filter((q) => !!STUDIES[q.type].pane === !!STUDIES[s.type].pane);
    const k = same.indexOf(s);
    const other = same[k + by];
    if (!other) return false;
    const a = this.list.indexOf(s);
    const b = this.list.indexOf(other);
    [this.list[a], this.list[b]] = [this.list[b], this.list[a]];
    return true;
  }

  get overlays() {
    return this.list.filter((s) => !STUDIES[s.type].pane);
  }

  get panes() {
    return this.list.filter((s) => STUDIES[s.type].pane);
  }

  title(s) {
    const def = STUDIES[s.type];
    return def.label ? def.label(s.params) : def.name;
  }

  // The values of an indicator on these bars, worked out once per change of the bars or inputs.
  values(s, series) {
    const key = series.symbol + '|' + series.tf + '|' + series.rev + '|' + series.length + '|' + JSON.stringify(s.params);
    let c = this.cache.get(s.id);
    if (!c || c.key !== key) {
      let values = {};
      try {
        values = compute(s.type, series.bars, s.params);
      } catch (e) {
        // inputs that make no sense: nothing drawn
      }
      c = { key, values, shift: shiftOf(s.type, s.params) };
      this.cache.set(s.id, c);
    }
    return c;
  }

  // Each shown line's value at bar i, for the legend: [{label, color, text}].
  readout(s, series, i, fmtPrice) {
    if (!series || !series.length) return [];
    const { values, shift } = this.values(s, series);
    const def = STUDIES[s.type];
    const out = [];
    for (const pl of def.plots) {
      const look = s.look[pl.key];
      if (!look || !look.show) continue;
      const arr = values[pl.key] || [];
      const v = arr[i - (shift[pl.key] || 0)];
      out.push({ label: pl.label, color: pl.kind === 'hist' && v < 0 && pl.down ? pl.down : look.color, text: Number.isFinite(v) ? (def.pane ? valueText(v) : fmtPrice(v)) : 'n/a' });
    }
    return out;
  }

  // The lowest and highest value an overlay shows between bars i0 and i1, for the chart's auto scale.
  rangeOf(s, series, i0, i1) {
    if (s.hidden) return null;
    const { values, shift } = this.values(s, series);
    let lo = Infinity;
    let hi = -Infinity;
    for (const pl of STUDIES[s.type].plots) {
      if (!s.look[pl.key] || !s.look[pl.key].show) continue;
      const arr = values[pl.key] || [];
      const sh = shift[pl.key] || 0;
      for (let j = Math.max(0, Math.floor(i0)); j <= Math.ceil(i1); j++) {
        const v = arr[j - sh];
        if (Number.isFinite(v)) {
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
    }
    return lo <= hi ? { lo, hi } : null;
  }

  // ---- drawing ---------------------------------------------------------------------------------

  // The overlays on the bars. c: the chart's context; view: its View; y: price to y.
  drawOverlays(c, series, view, i0, i1) {
    for (const s of this.overlays) {
      if (s.hidden) continue;
      const { values, shift } = this.values(s, series);
      this.drawPlots(c.g, s, values, shift, view, i0, i1, (v) => view.yOf(v), series);
      // the last value of each line on the price scale
      for (const pl of STUDIES[s.type].plots) {
        const look = s.look[pl.key];
        if (!look || !look.show || pl.kind === 'dots') continue;
        const arr = values[pl.key] || [];
        const v = arr[series.length - 1 - (shift[pl.key] || 0)];
        if (Number.isFinite(v)) c.priceTags.push({ y: view.yOf(v), text: c.fmt(v), bg: look.color });
      }
    }
  }

  // The scale of a pane's indicator: its fixed range, or what its lines show on screen.
  paneScale(s, series, i0, i1, top, h) {
    const def = STUDIES[s.type];
    let lo;
    let hi;
    if (def.range) [lo, hi] = def.range;
    else {
      const { values, shift } = this.values(s, series);
      lo = Infinity;
      hi = -Infinity;
      for (const pl of def.plots) {
        if (!s.look[pl.key] || !s.look[pl.key].show) continue;
        if (pl.kind === 'hist') [lo, hi] = [Math.min(lo, 0), Math.max(hi, 0)];
        const arr = values[pl.key] || [];
        const sh = shift[pl.key] || 0;
        for (let j = Math.max(0, Math.floor(i0)); j <= Math.ceil(i1); j++) {
          const v = arr[j - sh];
          if (Number.isFinite(v)) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
        }
      }
      if (!(lo <= hi)) [lo, hi] = [0, 1];
      if (hi === lo) [lo, hi] = [lo - 1, hi + 1];
      const pad = (hi - lo) * 0.08;
      [lo, hi] = [lo - pad, hi + pad];
    }
    const inner = Math.max(4, h - 12);
    return { lo, hi, top, h, y: (v) => top + 6 + ((hi - v) / (hi - lo)) * inner, v: (y) => hi - ((y - top - 6) / inner) * (hi - lo) };
  }

  // One pane's indicator: its levels, band and lines, within the pane (the chart clips it). Returns
  // what the price scale shows for it: {ticks: [{y, text}], tags: [{y, text, bg}]}.
  drawPane(c, s, series, view, i0, i1, sc, gridColor) {
    const g = c.g;
    const def = STUDIES[s.type];
    const span = sc.hi - sc.lo;
    const ticks = priceTicks(sc.hi, sc.lo, sc.h - 12, 26).filter((v) => sc.y(v) > sc.top + 8 && sc.y(v) < sc.top + sc.h - 8);
    if (gridColor) {
      g.strokeStyle = gridColor;
      g.lineWidth = c.hair;
      g.setLineDash([]);
      g.beginPath();
      for (const v of ticks) {
        const y = c.mid(sc.y(v));
        g.moveTo(0, y);
        g.lineTo(c.w, y);
      }
      g.stroke();
    }
    if (def.band) {
      const [a, b] = def.band.map(sc.y);
      g.fillStyle = BAND;
      g.fillRect(0, Math.min(a, b), c.w, Math.abs(b - a));
    }
    if (def.levels) {
      g.strokeStyle = LEVEL;
      g.lineWidth = c.hair;
      g.setLineDash([4, 4]);
      g.beginPath();
      for (const v of def.levels) {
        const y = c.mid(sc.y(v));
        g.moveTo(0, y);
        g.lineTo(c.w, y);
      }
      g.stroke();
      g.setLineDash([]);
    }
    const tags = [];
    if (!s.hidden) {
      const { values, shift } = this.values(s, series);
      this.drawPlots(g, s, values, shift, view, i0, i1, sc.y, series, sc);
      for (const pl of def.plots) {
        const look = s.look[pl.key];
        if (!look || !look.show) continue;
        const arr = values[pl.key] || [];
        const v = arr[series.length - 1 - (shift[pl.key] || 0)];
        if (Number.isFinite(v)) tags.push({ y: sc.y(v), text: valueText(v, span), bg: pl.kind === 'hist' && v < 0 && pl.down && !pl.byBar ? pl.down : look.color });
      }
    }
    return { ticks: ticks.map((v) => ({ y: sc.y(v), text: valueText(v, span) })), tags };
  }

  // An indicator's lines, dots, histograms and fills between bars i0 and i1.
  drawPlots(g, s, values, shift, view, i0, i1, y, series, sc) {
    const def = STUDIES[s.type];
    const a = Math.floor(i0) - 1;
    const b = Math.ceil(i1) + 1;
    const at = (key, j) => {
      const arr = values[key];
      return arr ? arr[j - (shift[key] || 0)] : NaN;
    };
    // fills first, under the lines; a cloud takes its colour from which line is on top
    for (const f of def.fills || []) {
      if (!s.look[f.a] || !s.look[f.a].show || !s.look[f.b] || !s.look[f.b].show) continue;
      const over = new Path2D();
      const under = new Path2D();
      for (let j = a; j < b; j++) {
        const [p1, q1, p2, q2] = [at(f.a, j), at(f.b, j), at(f.a, j + 1), at(f.b, j + 1)];
        if (![p1, q1, p2, q2].every(Number.isFinite)) continue;
        const path = f.below && p1 + p2 < q1 + q2 ? under : over;
        const x1 = view.xOf(j);
        const x2 = view.xOf(j + 1);
        path.moveTo(x1, y(p1));
        path.lineTo(x2, y(p2));
        path.lineTo(x2, y(q2));
        path.lineTo(x1, y(q1));
        path.closePath();
      }
      g.fillStyle = f.color;
      g.fill(over);
      if (f.below) {
        g.fillStyle = f.below;
        g.fill(under);
      }
    }
    for (const pl of def.plots) {
      const look = s.look[pl.key];
      if (!look || !look.show) continue;
      if (pl.kind === 'hist') {
        const w = Math.max(1, view.barW * 0.6);
        const base = sc ? sc.y(Math.max(sc.lo, Math.min(sc.hi, 0))) : y(0);
        for (let j = Math.max(0, a); j <= b; j++) {
          const v = at(pl.key, j);
          if (!Number.isFinite(v)) continue;
          const bar = series.bars[j];
          const up = pl.byBar ? !bar || bar.c >= bar.o : v >= 0;
          g.fillStyle = up ? look.color : pl.down || look.color;
          const yv = y(v);
          g.fillRect(view.xOf(j) - w / 2, Math.min(base, yv), w, Math.max(1, Math.abs(yv - base)));
        }
      } else if (pl.kind === 'dots') {
        const r = Math.max(1.2, Math.min(2.6, view.barW * 0.18)) * Math.max(0.5, look.width / 2);
        g.fillStyle = look.color;
        g.beginPath();
        for (let j = a; j <= b; j++) {
          const v = at(pl.key, j);
          if (!Number.isFinite(v)) continue;
          const x = view.xOf(j);
          const yy = y(v);
          g.moveTo(x + r, yy);
          g.arc(x, yy, r, 0, Math.PI * 2);
        }
        g.fill();
      } else {
        g.strokeStyle = look.color;
        g.lineWidth = look.width;
        g.lineJoin = 'round';
        g.setLineDash([]);
        g.beginPath();
        let pen = false;
        for (let j = a; j <= b; j++) {
          const v = at(pl.key, j);
          if (!Number.isFinite(v)) {
            pen = false;
            continue;
          }
          const x = view.xOf(j);
          if (pen) g.lineTo(x, y(v));
          else g.moveTo(x, y(v));
          pen = true;
        }
        g.stroke();
      }
    }
  }

  // The overlay whose line passes within a few pixels of (x, y), else null.
  hitOverlay(series, view, x, y) {
    const j = Math.round(view.iOf(x));
    for (let k = this.list.length - 1; k >= 0; k--) {
      const s = this.list[k];
      const def = STUDIES[s.type];
      if (def.pane || s.hidden) continue;
      const { values, shift } = this.values(s, series);
      for (const pl of def.plots) {
        if (!s.look[pl.key] || !s.look[pl.key].show) continue;
        const arr = values[pl.key] || [];
        for (const jj of [j - 1, j, j + 1]) {
          const v1 = arr[jj - (shift[pl.key] || 0)];
          const v2 = arr[jj + 1 - (shift[pl.key] || 0)];
          if (!Number.isFinite(v1)) continue;
          const x1 = view.xOf(jj);
          const y1 = view.yOf(v1);
          if (Math.hypot(x - x1, y - y1) <= 5) return s;
          if (Number.isFinite(v2)) {
            const x2 = view.xOf(jj + 1);
            const y2 = view.yOf(v2);
            if (x >= Math.min(x1, x2) && x <= Math.max(x1, x2)) {
              const yy = y1 + ((x - x1) / (x2 - x1 || 1)) * (y2 - y1);
              if (Math.abs(yy - y) <= 4) return s;
            }
          }
        }
      }
    }
    return null;
  }
}
