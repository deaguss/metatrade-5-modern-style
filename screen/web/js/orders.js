// What the orders panel lists: every open position and pending order of the account (whatever the
// charts show), positions first, each with what its x does: close a position, remove an order.
import { formatPrice, pipSize } from './util.js';
import { resultText } from './ticketcore.js';

// trades: the EA's trades message ({list}); o: {hide (the money hidden), cash(v) (money as text),
// quote(symbol) ({bid, ask} or nothing)}.
export function orderRows(trades, o) {
  const list = trades && Array.isArray(trades.list) ? trades.list : [];
  return list.map((t) => {
    const position = t.kind === 'position';
    const digits = Number.isFinite(t.digits) ? t.digits : 2;
    const row = {
      ticket: t.ticket,
      symbol: t.symbol,
      position,
      side: t.type + ' ' + t.lots,
      buy: t.side > 0,
      at: formatPrice(t.open, digits),
      result: 'pending',
      up: true,
      action: position ? 'close' : 'remove',
      locked: !!t.locked,
    };
    if (position) {
      row.up = t.profit >= 0;
      if (o.hide) {
        // where it would close: a buy at the bid, a sell at the ask
        const q = o.quote(t.symbol);
        const price = q ? (t.side > 0 ? q.bid : q.ask) : NaN;
        const pip = pipSize(t.symbol, digits, Math.pow(10, -digits));
        const slMoney = t.sl > 0 && Number.isFinite(t.slMoney) ? t.slMoney : NaN;
        row.result = resultText({ side: t.side, open: t.open, profit: t.profit, slMoney }, price, pip);
      } else row.result = o.cash(t.profit);
    }
    return row;
  }).sort((a, b) => b.position - a.position || a.symbol.localeCompare(b.symbol) || a.ticket - b.ticket);
}
