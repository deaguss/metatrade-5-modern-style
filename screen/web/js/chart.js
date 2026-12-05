// The chart: one canvas with the bars, grid, scales, crosshair, drawings and indicators (on the bars,
// or in panes under them, on the same time scale), and the mouse on it.
// It draws on the next animation frame after anything changed, and only the bars on screen.
import { View, priceTicks, stepDigits } from './scale.js';
import { timeLabels, crosshairTime, countdown, tfSeconds } from './timeframes.js';
import { formatPrice, withAlpha, textOn, clamp, pipSize } from './util.js';
import { DEFAULT_STYLE, FONT, dash } from './style.js';
import { Drawings } from './drawings.js';
import { setPixelRatio } from './tools.js';
import { Studies, valueText } from './studies.js';
import { pressTarget } from './pointer.js';

const TIME_H = 28;

// The mouse pointer on the plot, as on the big charting sites: a thin cross (light, with a dark edge
// so it shows on any background), a small dot, or the usual arrow. A drawing tool always uses the cross.
const svgCursor = (svg, x, y, fallback) => 'url("data:image/svg+xml;utf8,' + svg.replace(/#/g, '%23').replace(/"/g, "'") + '") ' + x + ' ' + y + ', ' + fallback;
const CROSS = svgCursor('<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19"><path d="M9.5 0v19M0 9.5h19" stroke="#000" stroke-opacity=".55" stroke-width="3"/><path d="M9.5 0v19M0 9.5h19" stroke="#fff" stroke-width="1"/></svg>', 9, 9, 'crosshair');
const DOT = svgCursor('<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11"><circle cx="5.5" cy="5.5" r="2.5" fill="#fff" stroke="#000" stroke-opacity=".6"/></svg>', 5, 5, 'default');
export const CURSORS = { cross: CROSS, dot: DOT, arrow: 'default' };

export class Chart {
  constructor(el) {
    this.el = el;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'chart-canvas';
    el.appendChild(this.canvas);
    this.g = this.canvas.getContext('2d', { alpha: false });
    this.view = new View();
    this.drawings = new Drawings();
    this.studies = new Studies();
    this.subPanes = [];    // the indicators' panes under the bars: {study, top, h, scale}
    this.timeY = 0;        // where the time scale begins
    this.cursorNow = '';
    this.layers = [];      // the ticket's lines, drawn after the drawings (what a press grabs: pressTarget)
    this.layer = null;     // the layer a press went to
    this.series = null;
    this.style = DEFAULT_STYLE;
    this.symbol = '';
    this.tf = 'M15';
    this.spec = null;
    this.bid = NaN;
    this.ask = NaN;
    this.equity = 0;
    this.hideMoney = false;   // amounts in the account's currency hidden (drawings show R instead)
    this.serverOffset = 0;   // server time minus this PC's time, ms
    this.times = [];
    this.W = 0;
    this.H = 0;
    this.axisW = 64;
    this.mouse = null;
    this.mode = null;
    this.dirty = true;
    this.lastData = 0;       // when the last live bar arrived (performance.now)
    this.message = '';       // shown in the middle when there is nothing to draw
    this.cursorMode = 'cross';   // the pointer on the plot: 'cross', 'dot' or 'arrow'
    this.onNeedHistory = () => {};
    this.onHover = () => {};
    this.onFrame = () => {};
    this.onOpenSettings = () => {};
    this.onContextMenu = () => {};
    this.onViewChange = () => {};
    this.onStudyMenu = () => {};       // (study, clientX, clientY): a right-click on an indicator
    this.onStudySettings = () => {};   // (study): a double-click on one
    this.onStudiesChange = () => {};   // a pane resized
    this.onLayout = () => {};          // the panes moved (the page places their legends)

    // The canvas is sized in the screen's own pixels (125% display scale and the like included), so
    // a 1 px line is one pixel of the screen and nothing is drawn between two pixels (blurred).
    const ro = new ResizeObserver((entries) => {
      const box = entries[0].devicePixelContentBoxSize && entries[0].devicePixelContentBoxSize[0];
      this.resize(box ? box.inlineSize : 0, box ? box.blockSize : 0);
    });
    try {
      ro.observe(el, { box: 'device-pixel-content-box' });
    } catch (e) {
      ro.observe(el);
    }
    this.ro = ro;
    this.alive = true;
    this.resize();
    this.bindMouse();
    const loop = () => {
      if (!this.alive) return;
      if (this.dirty) this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    // The countdown and the tick age change every second even without ticks.
    this.ticker = setInterval(() => {
      if (this.style.priceLine.countdown) this.dirty = true;
    }, 1000);
  }

  // A chart taken off the screen (a split view made smaller): it stops drawing and lets go of its canvas.
  destroy() {
    this.alive = false;
    clearInterval(this.ticker);
    this.ro.disconnect();
    this.canvas.remove();
  }

  invalidate() {
    this.dirty = true;
  }

  get digits() {
    return this.series ? this.series.digits : 2;
  }

  get serverNow() {
    return (Date.now() + this.serverOffset) / 1000;
  }

  resize(deviceW, deviceH) {
    const dpr = window.devicePixelRatio || 1;
    const r = this.el.getBoundingClientRect();
    const dw = deviceW > 0 ? deviceW : Math.round(r.width * dpr);
    const dh = deviceH > 0 ? deviceH : Math.round(r.height * dpr);
    this.canvas.width = Math.max(1, dw);
    this.canvas.height = Math.max(1, dh);
    this.canvas.style.width = dw / dpr + 'px';
    this.canvas.style.height = dh / dpr + 'px';
    this.W = Math.max(100, dw / dpr);
    this.H = Math.max(80, dh / dpr);
    this.dpr = dpr;
    setPixelRatio(dpr);
    this.layout();
    this.dirty = true;
    // A new size clears the canvas: drawn again at once (before the screen shows it), not on the
    // next frame, so the chart does not flicker while a panel beside it is dragged.
    if (this.alive) this.render();
  }

  // A 1-pixel line's centre on the screen's pixel grid, in CSS pixels.
  mid(v) {
    return (Math.floor(v * this.dpr) + 0.5) / this.dpr;
  }

  get hair() {
    return 1 / this.dpr;
  }

  layout() {
    this.g.font = this.style.scales.fontSize + 'px ' + FONT;
    const sample = this.series && this.series.length ? formatPrice(this.series.last.h * 1.2, this.digits) : '0000.00';
    this.axisW = Math.max(56, Math.ceil(this.g.measureText(sample).width) + 22);
    this.view.w = this.W - this.axisW;
    // The indicators' panes take the bottom of the plot, each its own height (or a fifth of the
    // plot); the bars keep at least a third.
    const plotH = this.H - TIME_H;
    const list = this.studies.panes;
    const want = list.map((s) => (s.height > 0 ? s.height : Math.round(clamp(plotH * 0.2, 60, 150))));
    const room = Math.max(0, plotH - Math.max(60, plotH / 3));
    const total = want.reduce((a, h) => a + h, 0);
    const k = total > room ? room / total : 1;
    const hs = want.map((h) => Math.max(24, Math.floor(h * k)));
    this.view.h = Math.max(24, plotH - hs.reduce((a, h) => a + h, 0));
    let top = this.view.h;
    this.subPanes = list.map((study, i) => {
      const P = { study, top, h: hs[i], scale: null };
      top += hs[i];
      return P;
    });
    this.timeY = Math.max(plotH, top);
    this.onLayout();
  }

  // The indicators changed (added, removed, moved or resized): the panes are laid out again.
  studiesChanged() {
    this.layout();
    this.dirty = true;
  }

  // ---- data -----------------------------------------------------------------------------------

  setSeries(series, keepView) {
    this.series = series;
    this.times = series.bars.map((b) => b.t);
    this.layout();
    if (!keepView) {
      this.view.auto = true;
      this.view.right = series.length - 1 + Math.round(this.view.w / this.view.barW * 0.08);
    }
    this.message = series.length ? '' : 'No bars for ' + series.symbol + ' ' + series.tf + ' yet';
    this.dirty = true;
  }

  // Older bars arrived in front: the view stays on the same bars.
  prepended(count) {
    this.times = this.series.bars.map((b) => b.t);
    this.view.right += count;
    this.dirty = true;
  }

  // A bar from the feed (with its tick). Follows the newest bar when it was in view.
  live(row, tick) {
    if (!this.series) return;
    const n = this.series.length;
    const following = this.view.right >= n - 1 - 0.5;
    const kind = this.series.live(row);
    if (kind === 'append') {
      this.times.push(row[0]);
      if (following) this.view.right += 1;
    }
    if (tick) {
      if (Number.isFinite(tick.bid)) this.bid = tick.bid;
      if (Number.isFinite(tick.ask)) this.ask = tick.ask;
    }
    this.lastData = performance.now();
    this.dirty = true;
  }

  // ---- coordinates for the drawings ------------------------------------------------------------

  context() {
    const v = this.view;
    const s = this.series;
    const digits = this.digits;
    const spec = this.spec && this.spec.sym === this.symbol ? this.spec : null;
    const last = s && s.length ? s.last.c : NaN;
    return {
      g: this.g,
      digits,
      mid: (y) => this.mid(y),
      hair: this.hair,
      w: v.w,
      h: v.h,
      barW: v.barW,
      bg: this.style.background.color,
      x: (t) => v.xOf(s.indexAt(t)),
      y: (p) => v.yOf(p),
      fmt: (p) => formatPrice(p, digits),
      price: Number.isFinite(this.bid) ? this.bid : last,
      spec,
      symbol: this.symbol,
      pip: pipSize(this.symbol, digits, spec ? spec.point : Math.pow(10, -digits)),
      equity: this.equity,
      hideMoney: this.hideMoney,
      priceSpan: v.top - v.bottom,
      priceTags: [],
      timeTags: [],
      indexOf: (t) => s.indexAt(t),
      ohlc: s ? s.bars : [],
      timeAfter: (t, n) => s.timeAt(s.indexAt(t) + n),
      bars: (t1, t2) => Math.round(Math.abs(s.indexAt(t2) - s.indexAt(t1))),
      duration: (t1, t2) => duration(Math.abs(t2 - t1)),
      toPoint: (x, y, magnet) => this.pointAt(x, y, magnet),
      mouse: this.mouse && this.mouse.area === 'plot' ? { x: this.mouse.x, y: this.mouse.y } : null,
    };
  }

  // The chart point under the mouse: the bar's time, and the price (pulled onto the bar's open,
  // high, low or close with the magnet, when one is near).
  pointAt(x, y, magnet) {
    const v = this.view;
    const s = this.series;
    const i = Math.round(v.iOf(x));
    let p = v.pOf(y);
    if (magnet && i >= 0 && i < s.length) {
      const b = s.bars[i];
      let best = null;
      for (const q of [b.o, b.h, b.l, b.c]) {
        const d = Math.abs(v.yOf(q) - y);
        if (d < 30 && (!best || d < best.d)) best = { q, d };
      }
      if (best) p = best.q;
    }
    return { t: s.timeAt(i), p: Number(p.toFixed(this.digits)) };
  }

  // ---- painting -------------------------------------------------------------------------------

  render() {
    const t0 = performance.now();
    this.dirty = false;
    const g = this.g;
    const st = this.style;
    const v = this.view;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.paintBackground();
    const s = this.series;
    if (!s || !s.length) {
      this.paintMessage(this.message || 'Waiting for MetaTrader 5...');
      this.onFrame(performance.now() - t0, 0);
      return;
    }
    v.limit(s.length);
    const [i0, i1] = v.visible();
    if (v.auto) {
      let r = s.range(i0, i1);
      // the overlays' lines in view too (bands, clouds)
      for (const study of this.studies.overlays) {
        const q = r && this.studies.rangeOf(study, s, i0, i1);
        if (q) r = { lo: Math.min(r.lo, q.lo), hi: Math.max(r.hi, q.hi) };
      }
      if (r) v.fit(r.lo, r.hi, st.margins.top / 100, st.margins.bottom / 100);
    }
    const ticks = priceTicks(v.top, v.bottom, v.h, 34);
    const labels = timeLabels(this.times, i0, i1, this.tf, v.barW);
    const c = this.context();

    g.save();
    g.beginPath();
    g.rect(0, 0, v.w, v.h);
    g.clip();
    this.paintGrid(ticks, labels);
    if (st.watermark.show) this.paintWatermark();
    this.paintBars(i0, i1);
    this.studies.drawOverlays(c, s, v, i0, i1);
    this.paintPriceLines();
    this.drawings.draw(c);
    for (const L of this.layers) L.draw(c);
    this.paintCrosshair();
    g.restore();
    const panes = this.subPanes.map((P) => this.paintSubPane(P, i0, i1, labels, c));

    this.paintPriceAxis(ticks, c.priceTags, panes);
    this.paintTimeAxis(labels, c.timeTags);
    if (i0 < 30 && !s.done) this.onNeedHistory();
    const took = performance.now() - t0;
    const sinceData = this.lastData ? performance.now() - this.lastData : 0;
    this.lastData = 0;
    this.onFrame(took, sinceData);
    // What is under a still mouse moves too (live prices, zoom): the pointer follows.
    if (!this.mode && this.mouse) this.updateCursor();
  }

  // One indicator's pane: its own scale, grid, levels and lines, and the crosshair through it.
  paintSubPane(P, i0, i1, labels, c) {
    const g = this.g;
    const v = this.view;
    const st = this.style;
    const sc = this.studies.paneScale(P.study, this.series, i0, i1, P.top, P.h);
    P.scale = sc;
    g.save();
    g.beginPath();
    g.rect(0, P.top, v.w, P.h);
    g.clip();
    if (st.grid.vert) {
      g.strokeStyle = st.grid.color;
      g.lineWidth = this.hair;
      g.setLineDash([]);
      g.beginPath();
      for (const l of labels) {
        const x = this.mid(v.xOf(l.i));
        g.moveTo(x, P.top);
        g.lineTo(x, P.top + P.h);
      }
      g.stroke();
    }
    const out = this.studies.drawPane(c, P.study, this.series, v, i0, i1, sc, st.grid.horz ? st.grid.color : null);
    const m = this.mouse;
    if (this.crossOn()) {
      const ch = st.crosshair;
      g.strokeStyle = ch.color;
      g.lineWidth = Math.max(1, Math.round(ch.width * this.dpr)) / this.dpr;
      g.setLineDash(dash(ch.style, 1));
      g.beginPath();
      const x = this.mid(v.xOf(Math.round(v.iOf(m.x))));
      g.moveTo(x, P.top);
      g.lineTo(x, P.top + P.h);
      if (m.area === 'sub' && m.y >= P.top && m.y < P.top + P.h) {
        g.moveTo(0, this.mid(m.y));
        g.lineTo(v.w, this.mid(m.y));
        out.cross = { y: m.y, text: valueText(sc.v(m.y), sc.hi - sc.lo) };
      }
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
    return { P, ...out };
  }

  // The crosshair shows while the mouse is on the bars or a pane, and not while the chart is dragged.
  crossOn() {
    const m = this.mouse;
    return !!m && (m.area === 'plot' || m.area === 'sub') && this.mode !== 'pan' && this.mode !== 'divider';
  }

  paintBackground() {
    const g = this.g;
    const b = this.style.background;
    if (b.gradient) {
      const grad = g.createLinearGradient(0, 0, 0, this.H);
      grad.addColorStop(0, b.top);
      grad.addColorStop(1, b.color);
      g.fillStyle = grad;
    } else g.fillStyle = b.color;
    g.fillRect(0, 0, this.W, this.H);
  }

  paintMessage(text) {
    const g = this.g;
    g.fillStyle = this.style.scales.text;
    g.font = '14px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    String(text).split('\n').forEach((line, k, all) => g.fillText(line, this.W / 2, this.H / 2 + (k - (all.length - 1) / 2) * 22));
    g.textAlign = 'left';
  }

  paintGrid(ticks, labels) {
    const g = this.g;
    const v = this.view;
    const grid = this.style.grid;
    if (!grid.vert && !grid.horz) return;
    g.strokeStyle = grid.color;
    g.lineWidth = this.hair;
    g.setLineDash([]);
    g.beginPath();
    if (grid.horz) for (const p of ticks) {
      const y = this.mid(v.yOf(p));
      g.moveTo(0, y);
      g.lineTo(v.w, y);
    }
    if (grid.vert) for (const l of labels) {
      const x = this.mid(v.xOf(l.i));
      g.moveTo(x, 0);
      g.lineTo(x, v.h);
    }
    g.stroke();
  }

  paintWatermark() {
    const g = this.g;
    const v = this.view;
    g.fillStyle = this.style.watermark.color;
    g.font = '700 ' + Math.round(Math.min(96, v.w / 8)) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(this.symbol + ', ' + this.tf, v.w / 2, v.h / 2);
    g.textAlign = 'left';
  }

  paintBars(i0, i1) {
    const g = this.g;
    const v = this.view;
    const s = this.series;
    const st = this.style;
    const type = st.chartType;
    const a = Math.max(0, i0);
    const b = Math.min(s.length - 1, i1);
    if (b < a) return;
    if (type === 'line' || type === 'area') {
      g.beginPath();
      for (let i = a; i <= b; i++) {
        const x = v.xOf(i);
        const y = v.yOf(s.bars[i].c);
        if (i === a) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.setLineDash([]);
      g.lineWidth = st.line.width;
      g.strokeStyle = st.line.color;
      g.lineJoin = 'round';
      g.stroke();
      if (type === 'area') {
        g.lineTo(v.xOf(b), v.h);
        g.lineTo(v.xOf(a), v.h);
        g.closePath();
        const grad = g.createLinearGradient(0, 0, 0, v.h);
        grad.addColorStop(0, withAlpha(st.line.color, 0.35));
        grad.addColorStop(1, withAlpha(st.line.color, 0.02));
        g.fillStyle = grad;
        g.fill();
      }
      return;
    }
    // Candles are drawn in the screen's own pixels: every edge on a pixel, every body an odd number
    // of pixels wide around a one-pixel wick.
    const cs = st.candles;
    const d = this.dpr;
    let bodyW = Math.max(1, Math.floor(v.barW * 0.72 * d));
    if (bodyW % 2 === 0) bodyW -= 1;
    const half = (bodyW - 1) / 2;
    const wick = Math.max(1, Math.floor(d));
    const wl = Math.floor((wick - 1) / 2);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.setLineDash([]);
    g.lineWidth = 1;
    for (let i = a; i <= b; i++) {
      const bar = s.bars[i];
      const up = bar.c >= bar.o;
      const x = Math.round(v.xOf(i) * d);
      const yo = Math.round(v.yOf(bar.o) * d);
      const yc = Math.round(v.yOf(bar.c) * d);
      const yh = Math.round(v.yOf(bar.h) * d);
      const yl = Math.round(v.yOf(bar.l) * d);
      if (type === 'bars') {
        g.fillStyle = up ? cs.upBody : cs.downBody;
        g.fillRect(x - wl, yh, wick, Math.max(1, yl - yh + 1));
        g.fillRect(x - half, yo, half + 1, wick);
        g.fillRect(x, yc, half + 1, wick);
        continue;
      }
      if (cs.wick) {
        g.fillStyle = up ? cs.upWick : cs.downWick;
        g.fillRect(x - wl, yh, wick, Math.max(1, yl - yh + 1));
      }
      const top = Math.min(yo, yc);
      const h = Math.max(1, Math.max(yo, yc) - top);
      const hollow = type === 'hollow' && up;
      if (cs.body && !hollow) {
        g.fillStyle = up ? cs.upBody : cs.downBody;
        g.fillRect(x - half, top, bodyW, h);
      }
      if ((cs.border || hollow) && bodyW > 2) {
        g.strokeStyle = up ? (hollow ? cs.upBody : cs.upBorder) : cs.downBorder;
        g.strokeRect(x - half + 0.5, top + 0.5, bodyW - 1, Math.max(0, h - 1));
      }
    }
    g.restore();
  }

  lastPriceColor() {
    const s = this.series;
    const pl = this.style.priceLine;
    if (pl.color) return pl.color;
    const last = s.last;
    return last.c >= last.o ? this.style.candles.upBody : this.style.candles.downBody;
  }

  paintPriceLines() {
    const g = this.g;
    const v = this.view;
    const pl = this.style.priceLine;
    if (pl.show) {
      const y = this.mid(v.yOf(this.series.last.c));
      g.strokeStyle = this.lastPriceColor();
      g.lineWidth = this.hair;
      g.setLineDash([1, 2]);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(v.w, y);
      g.stroke();
    }
    if (pl.bidAsk && Number.isFinite(this.ask)) {
      const y = this.mid(v.yOf(this.ask));
      g.strokeStyle = '#f23645';
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(v.w, y);
      g.stroke();
    }
    g.setLineDash([]);
  }

  paintCrosshair() {
    const m = this.mouse;
    if (!this.crossOn()) return;
    const g = this.g;
    const v = this.view;
    const ch = this.style.crosshair;
    const i = Math.round(v.iOf(m.x));
    const x = this.mid(v.xOf(i));
    const y = this.mid(m.y);
    g.strokeStyle = ch.color;
    g.lineWidth = Math.max(1, Math.round(ch.width * this.dpr)) / this.dpr;
    g.setLineDash(dash(ch.style, 1));
    g.beginPath();
    if (m.area === 'plot') {
      g.moveTo(0, y);
      g.lineTo(v.w, y);
    }
    g.moveTo(x, 0);
    g.lineTo(x, v.h);
    g.stroke();
    g.setLineDash([]);
  }

  // A label on the price scale at y; anywhere: for a pane's scale (clipped to the pane).
  tag(y, text, bg, fg, sub, anywhere) {
    const g = this.g;
    const v = this.view;
    const fs = this.style.scales.fontSize;
    const h = sub ? fs * 2 + 10 : fs + 8;
    const top = Math.round(sub ? y - (fs + 8) / 2 : y - h / 2);
    if (!anywhere && (y < -h || y > v.h + h)) return;
    g.fillStyle = bg;
    g.beginPath();
    if (g.roundRect) g.roundRect(v.w + 1, top, this.axisW - 2, h, 3);
    else g.rect(v.w + 1, top, this.axisW - 2, h);
    g.fill();
    g.fillStyle = fg || textOn(bg);
    g.font = fs + 'px ' + FONT;
    g.textBaseline = 'middle';
    g.fillText(text, v.w + 8, top + (fs + 8) / 2 + 0.5);
    if (sub) g.fillText(sub, v.w + 8, top + (fs + 8) / 2 + fs + 2.5);
  }

  paintPriceAxis(ticks, tags, panes = []) {
    const g = this.g;
    const v = this.view;
    const st = this.style;
    g.fillStyle = st.background.color;
    g.fillRect(v.w, 0, this.axisW, this.H);
    g.strokeStyle = st.scales.line;
    g.lineWidth = this.hair;
    g.beginPath();
    g.moveTo(this.mid(v.w), 0);
    g.lineTo(this.mid(v.w), this.timeY);
    g.stroke();
    // the bars' scale stays beside the bars; each pane has its own
    g.save();
    g.beginPath();
    g.rect(v.w, 0, this.axisW, v.h);
    g.clip();
    const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
    const digits = stepDigits(step, this.digits);
    g.font = st.scales.fontSize + 'px ' + FONT;
    g.fillStyle = st.scales.text;
    g.textBaseline = 'middle';
    for (const p of ticks) {
      const y = v.yOf(p);
      if (y < 8 || y > v.h - 8) continue;
      g.fillText(p.toFixed(digits), v.w + 8, y);
    }
    for (const t of tags) this.tag(t.y, t.text, t.bg, t.fg);
    const s = this.series;
    if (st.priceLine.bidAsk && Number.isFinite(this.ask)) this.tag(v.yOf(this.ask), formatPrice(this.ask, this.digits), '#f23645');
    if (st.priceLine.show) {
      const sub = st.priceLine.countdown ? countdown(s.secondsLeft(this.serverNow)) : null;
      this.tag(v.yOf(s.last.c), formatPrice(s.last.c, this.digits), this.lastPriceColor(), null, sub);
    }
    const m = this.mouse;
    if (m && m.area === 'plot' && this.mode !== 'pan') this.tag(m.y, formatPrice(v.pOf(m.y), this.digits), '#363a45', '#ffffff');
    g.restore();
    for (const pane of panes) {
      const P = pane.P;
      g.save();
      g.beginPath();
      g.rect(v.w, P.top, this.axisW, P.h);
      g.clip();
      g.font = st.scales.fontSize + 'px ' + FONT;
      g.fillStyle = st.scales.text;
      g.textBaseline = 'middle';
      for (const t of pane.ticks) g.fillText(t.text, v.w + 8, t.y);
      for (const t of pane.tags) this.tag(t.y, t.text, t.bg, null, null, true);
      if (pane.cross) this.tag(pane.cross.y, pane.cross.text, '#363a45', '#ffffff', null, true);
      g.restore();
    }
    // a line between the bars and each pane, across the scale too
    if (panes.length) {
      g.strokeStyle = st.scales.line;
      g.lineWidth = this.hair;
      g.beginPath();
      for (const { P } of panes) {
        g.moveTo(0, this.mid(P.top));
        g.lineTo(this.W, this.mid(P.top));
      }
      g.stroke();
    }
  }

  paintTimeAxis(labels, tags) {
    const g = this.g;
    const v = this.view;
    const st = this.style;
    const ty = this.timeY;
    g.fillStyle = st.background.color;
    g.fillRect(0, ty, this.W, TIME_H);
    g.strokeStyle = st.scales.line;
    g.lineWidth = this.hair;
    g.beginPath();
    g.moveTo(0, this.mid(ty));
    g.lineTo(v.w, this.mid(ty));
    g.stroke();
    g.font = st.scales.fontSize + 'px ' + FONT;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    for (const l of labels) {
      const x = v.xOf(l.i);
      if (x < 20 || x > v.w - 20) continue;
      g.fillStyle = st.scales.text;
      g.font = (l.major ? '700 ' : '') + st.scales.fontSize + 'px ' + FONT;
      g.fillText(l.text, x, ty + TIME_H / 2);
    }
    const timeTag = (x, text, bg) => {
      g.font = st.scales.fontSize + 'px ' + FONT;
      const w = g.measureText(text).width + 14;
      const left = clamp(x - w / 2, 0, v.w - w);
      g.fillStyle = bg;
      g.beginPath();
      if (g.roundRect) g.roundRect(left, ty + 4, w, TIME_H - 8, 3);
      else g.rect(left, ty + 4, w, TIME_H - 8);
      g.fill();
      g.fillStyle = textOn(bg);
      g.fillText(text, left + w / 2, ty + TIME_H / 2);
    };
    for (const t of tags) timeTag(t.x, crosshairTime(t.t, this.tf), t.bg);
    const m = this.mouse;
    if (this.crossOn()) {
      const i = Math.round(v.iOf(m.x));
      timeTag(v.xOf(i), crosshairTime(this.series.timeAt(i), this.tf), '#363a45');
    }
    g.textAlign = 'left';
  }

  // ---- the mouse ------------------------------------------------------------------------------

  // What is at (x, y): the bars ('plot') and their price scale ('price'), an indicator's pane ('sub')
  // and its scale ('subAxis'), the line above a pane ('divider', dragged to resize it), the time scale.
  areaAt(x, y) {
    const v = this.view;
    if (y >= this.timeY) return x >= v.w ? 'corner' : 'time';
    if (this.dividerAt(y) >= 0) return 'divider';
    if (y < v.h) return x >= v.w ? 'price' : 'plot';
    return x >= v.w ? 'subAxis' : 'sub';
  }

  // The indicator pane at y, or null.
  paneAt(y) {
    return this.subPanes.find((P) => y >= P.top && y < P.top + P.h) || null;
  }

  // The pane whose top line is at y (a few pixels either way), or -1.
  dividerAt(y) {
    return this.subPanes.findIndex((P) => Math.abs(y - P.top) <= 3);
  }

  // The pointer shows what a press there would do (the press asks the same question: pressTarget),
  // and what is being done while the button is held. Asked again after each frame too, so it follows
  // what moved under a still mouse: live prices, a zoom, a tool picked or put away.
  updateCursor() {
    const m = this.mouse;
    let cur = 'default';
    let hover = null;
    const pointer = CURSORS[this.cursorMode] || CROSS;
    if (this.mode === 'pan') cur = 'grabbing';
    else if (this.mode === 'draw') cur = this.drawings.drag ? 'grabbing' : CROSS;
    else if (this.mode === 'layer') cur = this.layer && this.layer.drag ? 'ns-resize' : 'pointer';
    else if (this.mode === 'scaleP') cur = 'ns-resize';
    else if (this.mode === 'scaleT') cur = 'ew-resize';
    else if (this.mode === 'divider') cur = 'row-resize';
    else if (m && this.series && this.series.length) {
      if (m.area === 'plot') {
        const c = this.context();
        const t = pressTarget(this.drawings, this.layers, c, m.x, m.y);
        if (t.kind === 'create') cur = CROSS;
        else if (t.kind === 'handle' || t.kind === 'chip' || t.kind === 'drawing') cur = 'pointer';
        else if (t.kind === 'line') cur = 'ns-resize';
        else cur = pointer;
        if (t.item) hover = t.item.id;
      } else if (m.area === 'sub') cur = pointer;
      else if (m.area === 'price') cur = 'ns-resize';
      else if (m.area === 'time') cur = 'ew-resize';
      else if (m.area === 'divider') cur = 'row-resize';
    }
    if (!this.mode && this.drawings.hover !== hover) {
      this.drawings.hover = hover;
      this.dirty = true;
    }
    if (cur !== this.cursorNow) {
      this.cursorNow = cur;
      this.canvas.style.cursor = cur;
    }
  }

  bindMouse() {
    const cv = this.canvas;
    const pos = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    cv.addEventListener('pointerdown', (e) => {
      if (!this.series || !this.series.length) return;
      if (e.button === 2) return;
      if (e.button === 1) {
        e.preventDefault();
        return;
      }
      const { x, y } = pos(e);
      const area = this.areaAt(x, y);
      cv.setPointerCapture(e.pointerId);
      const v = this.view;
      this.mouse = { x, y, area };
      this.press = { x, y, right: v.right, top: v.top, bottom: v.bottom, barW: v.barW, auto: v.auto, sub: area === 'sub' };
      if (area === 'plot') {
        // One question decides what the press grabs, the same one the pointer shows: a long or short
        // position drawn over an order's line moves the drawing, not the order.
        const ctx = this.context();
        const t = pressTarget(this.drawings, this.layers, ctx, x, y);
        if (t.layer && t.layer.down(ctx, x, y)) {
          this.layer = t.layer;
          this.mode = 'layer';
        } else if (this.drawings.down(ctx, x, y, t.item)) this.mode = 'draw';
        else this.mode = 'pan';
      } else if (area === 'sub') this.mode = 'pan';
      else if (area === 'divider') {
        this.mode = 'divider';
        this.press.k = this.dividerAt(y);
        this.press.heights = this.subPanes.map((P) => P.h);
        this.press.mainH = v.h;
      } else if (area === 'price') this.mode = 'scaleP';
      else if (area === 'time') this.mode = 'scaleT';
      if (!this.mode) this.press = null;   // a pane's scale or the corner: nothing to drag
      this.updateCursor();
      this.dirty = true;
    });
    cv.addEventListener('pointermove', (e) => {
      const { x, y } = pos(e);
      this.mouse = { x, y, area: this.areaAt(x, y) };
      const v = this.view;
      const p = this.press;
      if (this.mode === 'layer') this.layer.move(this.context(), x, y);
      else if (this.mode === 'draw' || (!this.mode && this.drawings.pending)) this.drawings.move(this.context(), x, y);
      else if (this.mode === 'pan') {
        v.right = p.right - (x - p.x) / v.barW;
        // Free movement on the bars: dragging up or down moves the prices too, and ends auto scale
        // (in an indicator's pane only the time moves).
        if (!p.sub && (Math.abs(y - p.y) > 6 || !v.auto)) {
          if (v.auto) {
            v.auto = false;
            p.top = v.top;
            p.bottom = v.bottom;
            p.y = y;
          }
          const d = ((y - p.y) / v.h) * (p.top - p.bottom);
          v.top = p.top + d;
          v.bottom = p.bottom + d;
        }
        this.onViewChange();
      } else if (this.mode === 'scaleP') {
        const f = Math.exp((y - p.y) / 150);
        const mid = (p.top + p.bottom) / 2;
        v.top = mid + ((p.top - p.bottom) / 2) * f;
        v.bottom = mid - ((p.top - p.bottom) / 2) * f;
        v.auto = false;
        this.onViewChange();
      } else if (this.mode === 'scaleT') {
        const f = Math.exp((x - p.x) / 200);
        const keep = v.w;
        const i = p.right;
        v.barW = clamp(p.barW * f, 1, 80);
        v.right = i + (v.w - keep) / v.barW;
        this.onViewChange();
      } else if (this.mode === 'divider') this.dragDivider(y - p.y);
      const a = this.mouse.area;
      if ((a === 'plot' || a === 'sub') && this.series && this.series.length) this.onHover(Math.round(v.iOf(x)));
      this.updateCursor();
      this.dirty = true;
    });
    const end = (e) => {
      if (!this.mode) return;
      const { x, y } = pos(e);
      if (this.mode === 'draw') this.drawings.up(this.context(), x, y);
      if (this.mode === 'layer' && this.layer) this.layer.up(this.context(), x, y);
      if (this.mode === 'divider') this.onStudiesChange();
      this.layer = null;
      this.mode = null;
      this.press = null;
      if (this.mouse) this.mouse = { x, y, area: this.areaAt(x, y) };
      this.updateCursor();
      this.dirty = true;
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => {
      if (this.mode) return;
      this.mouse = null;
      this.drawings.hover = null;
      this.onHover(null);
      this.dirty = true;
    });
    cv.addEventListener('wheel', (e) => {
      if (!this.series || !this.series.length) return;
      e.preventDefault();
      const { x, y } = pos(e);
      const area = this.areaAt(x, y);
      const f = Math.pow(1.0015, -e.deltaY);
      if (area === 'price') this.view.scalePrice(1 / f, y);
      else this.view.zoomAt(f, Math.min(x, this.view.w));
      this.onViewChange();
      this.dirty = true;
    }, { passive: false });
    cv.addEventListener('dblclick', (e) => {
      if (!this.series || !this.series.length) return;
      const { x, y } = pos(e);
      const area = this.areaAt(x, y);
      if (area === 'price') this.view.auto = true;
      else if (area === 'time') this.resetTime();
      else if (area === 'sub') {
        const P = this.paneAt(y);
        if (P) this.onStudySettings(P.study);
      } else if (area === 'plot') {
        const hit = this.drawings.dblclick(this.context(), x, y);
        if (hit && hit !== true) this.onOpenSettings(hit);
        else if (!hit) {
          const s = this.studies.hitOverlay(this.series, this.view, x, y);
          if (s) this.onStudySettings(s);
        }
      }
      this.dirty = true;
    });
    cv.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.series || !this.series.length) return;
      const { x, y } = pos(e);
      if (this.drawings.cancel()) {
        this.dirty = true;
        return;
      }
      const area = this.areaAt(x, y);
      if (area === 'sub' || area === 'subAxis') {
        const P = this.paneAt(y);
        if (P) {
          this.onStudyMenu(P.study, e.clientX, e.clientY);
          return;
        }
      }
      const it = area === 'plot' ? this.drawings.hitItem(this.context(), x, y) : null;
      if (it) this.drawings.select(it.id);
      else if (area === 'plot') {
        const s = this.studies.hitOverlay(this.series, this.view, x, y);
        if (s) {
          this.onStudyMenu(s, e.clientX, e.clientY);
          return;
        }
      }
      this.onContextMenu(it, e.clientX, e.clientY);
      this.dirty = true;
    });
  }

  // The line above pane k dragged by dy: that pane and the one above it (the bars, for the first)
  // share the move; each keeps a useful height.
  dragDivider(dy) {
    const p = this.press;
    const k = p.k;
    if (k < 0 || !this.subPanes[k]) return;
    const MIN = 30;
    const above = k === 0 ? p.mainH : p.heights[k - 1];
    const minAbove = k === 0 ? Math.max(60, (this.H - TIME_H) / 3) : MIN;
    const d = clamp(dy, minAbove - above, p.heights[k] - MIN);
    this.subPanes[k].study.height = Math.round(p.heights[k] - d);
    if (k > 0) this.subPanes[k - 1].study.height = Math.round(p.heights[k - 1] + d);
    // the other panes keep the heights they have on screen
    this.subPanes.forEach((P, j) => {
      if (j !== k && j !== k - 1) P.study.height = p.heights[j];
    });
    this.layout();
  }

  resetTime() {
    const v = this.view;
    v.barW = 6;
    v.right = this.series.length - 1 + Math.round(v.w / v.barW * 0.08);
    v.auto = true;
    this.onViewChange();
    this.dirty = true;
  }

  scrollBy(bars) {
    this.view.right += bars;
    this.dirty = true;
  }

  zoom(factor) {
    this.view.zoomAt(factor, this.view.w);
    this.dirty = true;
  }

  get atEnd() {
    return !this.series || this.view.right >= this.series.length - 1;
  }
}

// "3d 4h", "2h 15m", "45m".
export function duration(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (d > 0) return d + 'd' + (h ? ' ' + h + 'h' : '');
  if (h > 0) return h + 'h' + (m ? ' ' + m + 'm' : '');
  return m + 'm';
}

export { tfSeconds };
