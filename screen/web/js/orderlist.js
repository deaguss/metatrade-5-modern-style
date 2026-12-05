// The orders panel at the bottom of the right column: the account's open positions and pending
// orders, whatever the charts show. A click on one shows its chart; its x closes the position or
// removes the order, through the ticket (MT5's preview and a Confirm, as on the chart). Its title
// folds it.
import { el, esc } from './ui.js';
import { icon } from './icons.js';
import { orderRows } from './orders.js';

export class OrderList {
  // root: the right column; o: {onPick(symbol), onAct(row) (its x), hide() (the money hidden),
  // cash(v), quote(symbol), open (unfolded at first), onFold(open)}
  constructor(root, o) {
    this.o = o;
    this.trades = null;
    this.linked = false;
    this.rows = [];
    this.wait = 0;
    this.key = '';
    const box = el('div', 'orders' + (o.open === false ? ' folded' : ''));
    box.innerHTML = '<button type="button" class="orders-head" title="Fold or unfold the orders"><span class="orders-fold"></span>' +
      '<b>Orders</b><span class="orders-n"></span><span class="grow"></span><span class="orders-sum"></span></button><div class="orders-list"></div>';
    this.el = box;
    this.$ = { head: box.querySelector('.orders-head'), fold: box.querySelector('.orders-fold'), n: box.querySelector('.orders-n'),
      sum: box.querySelector('.orders-sum'), list: box.querySelector('.orders-list') };
    this.$.head.addEventListener('click', () => {
      box.classList.toggle('folded');
      this.o.onFold(!box.classList.contains('folded'));
      this.paint();
    });
    this.$.list.addEventListener('click', (e) => {
      const row = e.target.closest('.order-row');
      if (!row) return;
      const r = this.rows.find((x) => String(x.ticket) === row.dataset.ticket);
      if (!r) return;
      if (e.target.closest('.x')) this.o.onAct(r);
      else this.o.onPick(r.symbol);
    });
    root.appendChild(box);
    this.paint();
  }

  setOpen(open) {
    this.el.classList.toggle('folded', !open);
    this.paint();
  }

  // The EA's trades message: every open position and pending order.
  update(trades) {
    this.trades = trades;
    this.linked = true;
    this.paint();
  }

  // A new price: with the money hidden, results in pips follow it (once a frame at most).
  quote(symbol) {
    if (!this.o.hide() || this.wait || !this.rows.some((r) => r.position && r.symbol === symbol)) return;
    this.wait = requestAnimationFrame(() => {
      this.wait = 0;
      this.paint();
    });
  }

  paint() {
    const hide = this.o.hide();
    const open = !this.el.classList.contains('folded');
    this.rows = orderRows(this.trades, { hide, cash: this.o.cash, quote: this.o.quote });
    const positions = this.rows.filter((r) => r.position);
    this.$.fold.innerHTML = icon(open ? 'chevron' : 'chevronRight', 14);
    this.$.n.textContent = this.rows.length ? String(this.rows.length) : '';
    // the open positions' result together, in money only when the money shows
    const sum = positions.reduce((s, r) => s + (this.trades.list.find((t) => t.ticket === r.ticket) || { profit: 0 }).profit, 0);
    this.$.sum.textContent = positions.length && !hide ? this.o.cash(sum) : '';
    this.$.sum.className = 'orders-sum ' + (sum >= 0 ? 'up' : 'down');
    if (!open) return;
    if (!this.rows.length) {
      this.$.list.innerHTML = '<div class="orders-empty">' + (this.linked ? 'No open positions or pending orders'
        : 'Your positions and orders show here once the ActionInna EA serves the ticket') + '</div>';
      return;
    }
    // The same rows as last time only get their texts set: rebuilt on every price, a row would lose a
    // click pressed on it before the next price came.
    const key = this.rows.map((r) => r.ticket + ':' + r.position).join(',');
    if (key !== this.key || !this.$.list.querySelector('.order-row')) {
      this.key = key;
      this.$.list.innerHTML = this.rows.map((r) => '<div class="order-row" data-ticket="' + esc(String(r.ticket)) + '" title="' +
        esc(r.symbol + ' #' + r.ticket + ': click to show its chart') + '">' +
        '<div class="o-main"><div class="o-line"><b class="o-sym">' + esc(r.symbol) + '</b><span class="o-res"><span></span><span></span></span></div>' +
        '<div class="o-line"><small class="o-side"></small><span class="o-at"></span></div></div>' +
        '<button type="button" class="x" title="' + (r.position ? 'Close this position' : 'Remove this order') + '">' + icon('close', 14) + '</button>' +
        '</div>').join('');
    }
    const els = this.$.list.querySelectorAll('.order-row');
    this.rows.forEach((r, i) => {
      const side = els[i].querySelector('.o-side');
      const at = els[i].querySelector('.o-at');
      const res = els[i].querySelector('.o-res');
      side.className = 'o-side ' + (r.buy ? 'buy' : 'sell');
      side.textContent = r.side;
      at.textContent = r.at;
      res.className = 'o-res ' + (r.position ? (r.up ? 'up' : 'down') : 'wait');
      // the R last and on the right; the pips before it go when the column is too narrow for both
      const parts = r.result.split(' · ');
      const [last, rest] = res.children;
      last.textContent = parts.pop();
      rest.textContent = parts.length ? parts.join(' · ') + ' ·' : '';
      res.title = r.result;
    });
  }
}
