// Symbols from one broker on another. Brokers name the same market differently ("XAUUSD",
// "XAUUSDm", "XAUUSD.r", "GOLD"), so the watchlist and the charts follow a change of broker by the
// part of the name that stays: its core. No page needed, so the tests use it on its own.
import { readItems } from './watchitems.js';

// Names for one market; each folds to the first.
const ALIASES = [
  ['XAUUSD', 'GOLD'],
  ['XAGUSD', 'SILVER'],
  ['US30', 'DJ30', 'DJI30', 'WS30', 'DOW30', 'USA30', 'DJIA'],
  ['US100', 'NAS100', 'USTEC', 'NDX100', 'NQ100', 'USTECH', 'NASDAQ'],
  ['US500', 'SPX500', 'SP500', 'USA500', 'SPX'],
  ['DE40', 'GER40', 'DAX40', 'GER30', 'DE30', 'DAX'],
  ['UK100', 'FTSE100', 'FTSE'],
  ['JP225', 'JPN225', 'NIKKEI225', 'NI225'],
  ['USOIL', 'WTI', 'XTIUSD', 'USOUSD', 'CRUDE'],
  ['UKOIL', 'BRENT', 'XBRUSD', 'UKOUSD'],
  ['BTCUSD', 'BITCOIN', 'XBTUSD'],
  ['ETHUSD', 'ETHEREUM'],
];
const FOLD = new Map(ALIASES.flatMap((names) => names.map((n) => [n, names[0]])));

// Words brokers put after a name for an account type.
const SUFFIX = /(CASH|PRO|ECN|RAW|STD|MICRO|MINI|PLUS|VIP|SPOT|ZERO)$/i;

// "XAUUSDm", "XAUUSD.r", "#XAUUSD", "xauusd_i", "XAUUSDpro" and "GOLD" are all "XAUUSD".
export function symbolCore(name) {
  let s = String(name || '').replace(/^[^A-Za-z0-9]+/, '').split(/[^A-Za-z0-9]/)[0];
  const word = SUFFIX.exec(s);
  if (word && s.length - word[0].length >= 3) s = s.slice(0, -word[0].length);
  const low = /^(.*[A-Z0-9])[a-z]+$/.exec(s);   // a small letter or two after the capitals: XAUUSDm
  if (low && low[1].length >= 3 && /[A-Z]/.test(low[1])) s = low[1];
  s = s.toUpperCase();
  return FOLD.get(s) || s;
}

// The words to look for a name with in all of a broker's symbols: its core and its other names.
export function searchWords(name) {
  const core = symbolCore(name);
  const names = ALIASES.find((a) => a[0] === core) || [core];
  return names.map((n) => n.toLowerCase());
}

// The broker's symbol for a name from another broker: the same name, else one with the same core
// (in Market Watch first, then the shortest). candidates: [{name, mw}]. Null when none is.
export function matchSymbol(name, candidates) {
  if (candidates.some((c) => c.name === name)) return name;
  const core = symbolCore(name);
  const same = candidates.filter((c) => symbolCore(c.name) === core);
  same.sort((a, b) => (b.mw !== false) - (a.mw !== false) || a.name.length - b.name.length || a.name.localeCompare(b.name));
  return same.length ? same[0].name : null;
}

// A watchlist moved onto another broker's names (map: old name -> new name). Names without one are
// left out (and listed), and two that become one show once; sections stay.
export function followItems(items, map) {
  const out = [];
  const missing = [];
  const seen = new Set();
  for (const it of items) {
    if (it.type !== 'symbol') out.push(it);
    else if (!map.get(it.name)) missing.push(it.name);
    else if (!seen.has(map.get(it.name))) {
      seen.add(map.get(it.name));
      out.push({ type: 'symbol', name: map.get(it.name) });
    }
  }
  return { items: out, missing };
}

// The saved watchlist: the list, the broker it is for, and each other broker's own list. The first
// file (version 1) had one list and no broker.
export function readWatchlist(data) {
  if (!data || !Array.isArray(data.items)) return null;
  const others = {};
  for (const [k, v] of Object.entries(data.others && typeof data.others === 'object' ? data.others : {})) {
    if (k && Array.isArray(v)) others[k] = readItems(v);
  }
  return { broker: typeof data.broker === 'string' ? data.broker : '', items: readItems(data.items), others };
}

// What a broker is known by: its company, else its server (from the feed's hello).
export function brokerKey(hello) {
  return hello ? String(hello.company || hello.server || '') : '';
}
